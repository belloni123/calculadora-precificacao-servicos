import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiUser } from "@/lib/api";
import { db } from "@/lib/db";
import { sendWelcomeEmail } from "@/lib/mailer";
import { PASSWORD_POLICY_MESSAGE, hashPassword, isStrongPassword, makeTemporaryPassword, normalizeEmail } from "@/lib/security";

const createUserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  cpf: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  accessEndsAt: z.string().optional().nullable(),
  password: z.string().refine(isStrongPassword, PASSWORD_POLICY_MESSAGE).optional().nullable(),
  sendEmail: z.boolean().optional()
});

export async function GET() {
  const { response } = await requireAdminApiUser();
  if (response) return response;

  const users = await db.user.findMany({
    include: { tenant: true },
    orderBy: [{ role: "asc" }, { createdAt: "desc" }]
  });

  return NextResponse.json({
    users: users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      cpf: user.cpf,
      phone: user.phone,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
      tenant: user.tenant
        ? {
            id: user.tenant.id,
            name: user.tenant.name,
            email: user.tenant.email,
            document: user.tenant.document,
            phone: user.tenant.phone,
            status: user.tenant.status,
            accessEndsAt: user.tenant.accessEndsAt,
            kiwifySubscriptionId: user.tenant.kiwifySubscriptionId
          }
        : null
    }))
  });
}

export async function POST(request: Request) {
  const { response } = await requireAdminApiUser();
  if (response) return response;

  const payload = await request.json().catch(() => null);
  const parsed = createUserSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json({ error: "Dados invalidos." }, { status: 400 });
  }

  const email = normalizeEmail(parsed.data.email);
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: "Ja existe um usuario com este e-mail." }, { status: 409 });
  }

  const password = parsed.data.password || makeTemporaryPassword();
  const accessEndsAt = parsed.data.accessEndsAt ? new Date(parsed.data.accessEndsAt) : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

  const tenant = await db.tenant.create({
    data: {
      name: parsed.data.name,
      email,
      document: parsed.data.cpf || "",
      phone: parsed.data.phone || "",
      status: "ACTIVE",
      accessStartsAt: new Date(),
      accessEndsAt
    }
  });

  const user = await db.user.create({
    data: {
      tenantId: tenant.id,
      email,
      name: parsed.data.name,
      cpf: parsed.data.cpf || "",
      phone: parsed.data.phone || "",
      passwordHash: await hashPassword(password),
      status: "ACTIVE",
      mustChangePassword: true
    }
  });

  let mailNote: string | null = null;
  if (parsed.data.sendEmail !== false) {
    const result = await sendWelcomeEmail({ to: user.email, name: user.name, password }).catch((error) => ({
      sent: false,
      reason: String(error)
    }));
    if (!result.sent) mailNote = result.reason || "E-mail nao enviado.";
  }

  return NextResponse.json(
    {
      user: { id: user.id, email: user.email },
      temporaryPassword: parsed.data.sendEmail === false || mailNote ? password : undefined,
      mailNote
    },
    { status: 201 }
  );
}
