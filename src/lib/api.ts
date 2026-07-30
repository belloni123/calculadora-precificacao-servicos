import { NextResponse } from "next/server";
import { getCurrentUser, hasActiveAccess } from "@/lib/auth";

export async function requireApiUser() {
  const user = await getCurrentUser();
  if (!user) {
    return { user: null, response: NextResponse.json({ error: "Nao autenticado." }, { status: 401 }) };
  }
  return { user, response: null };
}

export async function requireActiveApiUser() {
  const result = await requireApiUser();
  if (!result.user) return result;
  if (!hasActiveAccess(result.user)) {
    return { user: null, response: NextResponse.json({ error: "Acesso bloqueado ou expirado." }, { status: 403 }) };
  }
  return result;
}

export async function requireAdminApiUser() {
  const result = await requireApiUser();
  if (!result.user) return result;
  if (result.user.role !== "ADMIN") {
    return { user: null, response: NextResponse.json({ error: "Acesso administrativo necessario." }, { status: 403 }) };
  }
  return result;
}
