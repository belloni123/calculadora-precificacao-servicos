import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { PASSWORD_POLICY_MESSAGE, hashPassword, hashToken, isStrongPassword } from "@/lib/security";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const schema = z.object({
  token: z.string().min(20),
  password: z.string().refine(isStrongPassword, PASSWORD_POLICY_MESSAGE)
});

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json({ error: "Link invalido ou senha muito curta." }, { status: 400 });
  }

  const ip = getClientIp(request.headers);
  const rate = checkRateLimit(`reset:${ip}:${parsed.data.token.slice(0, 10)}`, 5, 60 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas. Aguarde alguns minutos e tente novamente." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } }
    );
  }

  const tokenHash = hashToken(parsed.data.token);
  const reset = await db.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: true }
  });

  if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
    return NextResponse.json({ error: "Link expirado ou invalido." }, { status: 400 });
  }

  await db.$transaction([
    db.user.update({
      where: { id: reset.userId },
      data: {
        passwordHash: await hashPassword(parsed.data.password),
        mustChangePassword: false,
        status: reset.user.status === "PENDING" ? "ACTIVE" : reset.user.status
      }
    }),
    db.passwordResetToken.update({
      where: { id: reset.id },
      data: { usedAt: new Date() }
    })
  ]);

  return NextResponse.json({ ok: true });
}
