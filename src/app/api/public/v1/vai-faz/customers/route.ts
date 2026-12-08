import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { sendWelcomeEmail } from "@/lib/mailer";
import { requirePublicApiKey } from "@/lib/public-api";
import { hashPassword, makeTemporaryPassword, normalizeEmail } from "@/lib/security";

const schema = z.object({
  email: z.email().max(254),
  name: z.string().trim().min(1).max(160),
  accessEndsAt: z.iso.datetime().transform((value) => new Date(value))
}).strict();

export async function POST(request: Request) {
  const { response } = await requirePublicApiKey(request, "customers:write");
  if (response) return response;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.accessEndsAt <= new Date())
    return NextResponse.json({ error: "Dados da compra inválidos." }, { status: 400 });

  const { name, accessEndsAt } = parsed.data;
  const email = normalizeEmail(parsed.data.email);
  const password = makeTemporaryPassword();
  const passwordHash = await hashPassword(password);

  try {
    await db.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: { name, email, accessStartsAt: new Date(), accessEndsAt }
      });
      await tx.user.create({
        data: { tenantId: tenant.id, email, name, passwordHash, mustChangePassword: true }
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      return NextResponse.json({ outcome: "existing" }, { headers: { "Cache-Control": "no-store" } });
    throw error;
  }

  const delivery = await sendWelcomeEmail({ to: email, name, password }).catch(() => ({ sent: false }));
  return NextResponse.json(
    { outcome: delivery.sent ? "created" : "welcome_uncertain" },
    { status: 201, headers: { "Cache-Control": "no-store" } }
  );
}
