import "server-only";

import type { Role, Tenant, User } from "@prisma/client";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";

export const AUTH_COOKIE = "b16_session";

type SessionPayload = {
  sub: string;
  role: Role;
  tenantId: string | null;
};

export type CurrentUser = User & { tenant: Tenant | null };

function getSecret() {
  const secret = process.env.AUTH_SECRET || "";
  if (process.env.NODE_ENV === "production" && secret.length < 32) {
    throw new Error("AUTH_SECRET precisa ter pelo menos 32 caracteres em producao.");
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(user: Pick<User, "id" | "role" | "tenantId">) {
  return new SignJWT({
    role: user.role,
    tenantId: user.tenantId
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(getSecret());
}

export async function setSessionCookie(user: Pick<User, "id" | "role" | "tenantId">) {
  const token = await createSessionToken(user);
  const cookieStore = await cookies();
  cookieStore.set(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
    priority: "high"
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(AUTH_COOKIE);
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (!payload.sub || typeof payload.role !== "string") return null;
    return {
      sub: payload.sub,
      role: payload.role as Role,
      tenantId: typeof payload.tenantId === "string" ? payload.tenantId : null
    };
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await getSession();
  if (!session) return null;

  return db.user.findUnique({
    where: { id: session.sub },
    include: { tenant: true }
  });
}

export function hasActiveAccess(user: CurrentUser) {
  if (user.role === "ADMIN") return user.status === "ACTIVE";
  if (user.status !== "ACTIVE") return false;
  if (!user.tenant || user.tenant.status !== "ACTIVE") return false;
  if (user.tenant.accessEndsAt && user.tenant.accessEndsAt < new Date()) return false;
  return true;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/dashboard");
  return user;
}
