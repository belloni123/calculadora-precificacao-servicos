import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { sendPasswordResetEmail } from "@/lib/mailer";
import { hashToken, makeToken, normalizeEmail } from "@/lib/security";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const schema = z.object({
  email: z.string().email()
});

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json({ ok: true });
  }

  const email = normalizeEmail(parsed.data.email);
  const ip = getClientIp(request.headers);
  const rate = checkRateLimit(`forgot:${email}:${ip}`, 3, 60 * 60 * 1000);
  if (!rate.allowed) return NextResponse.json({ ok: true });

  const user = await db.user.findUnique({ where: { email } });

  if (user) {
    const token = makeToken();
    await db.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000)
      }
    });

    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      token
    }).catch(() => ({ sent: false }));
  }

  return NextResponse.json({ ok: true });
}
