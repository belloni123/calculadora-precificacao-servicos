import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { hasActiveAccess, setSessionCookie } from "@/lib/auth";
import { normalizeEmail, verifyPassword } from "@/lib/security";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json({ error: "Informe um e-mail e uma senha válidos." }, { status: 400 });
  }

  const email = normalizeEmail(parsed.data.email);
  const ip = getClientIp(request.headers);
  const rate = checkRateLimit(`login:${email}:${ip}`, 5, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas para este e-mail. Aguarde alguns minutos e tente novamente." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } }
    );
  }

  const user = await db.user.findUnique({
    where: { email },
    include: { tenant: true }
  });

  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return NextResponse.json({ error: "E-mail ou senha inválidos." }, { status: 401 });
  }

  if (!hasActiveAccess(user)) {
    return NextResponse.json({ error: "Seu acesso está bloqueado ou expirado." }, { status: 403 });
  }

  await db.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() }
  });

  await setSessionCookie(user);

  return NextResponse.json({
    ok: true,
    redirectTo: user.role === "ADMIN" ? "/admin" : "/dashboard",
    user: {
      email: user.email,
      name: user.name,
      role: user.role
    }
  });
}
