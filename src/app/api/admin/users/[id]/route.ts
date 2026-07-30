import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiUser } from "@/lib/api";
import { db } from "@/lib/db";
import { PASSWORD_POLICY_MESSAGE, hashPassword, isStrongPassword, normalizeEmail } from "@/lib/security";

const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  cpf: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  userStatus: z.enum(["ACTIVE", "BLOCKED", "PENDING"]).optional(),
  tenantStatus: z.enum(["ACTIVE", "BLOCKED", "EXPIRED", "PENDING"]).optional(),
  accessEndsAt: z.string().optional().nullable(),
  password: z.string().refine(isStrongPassword, PASSWORD_POLICY_MESSAGE).optional().or(z.literal(""))
});

type Params = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: Params) {
  const { response } = await requireAdminApiUser();
  if (response) return response;

  const { id } = await params;
  const payload = await request.json().catch(() => null);
  const parsed = updateUserSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json({ error: "Dados invalidos." }, { status: 400 });
  }

  const user = await db.user.findUnique({ where: { id }, include: { tenant: true } });
  if (!user) return NextResponse.json({ error: "Usuario nao encontrado." }, { status: 404 });

  const email = parsed.data.email ? normalizeEmail(parsed.data.email) : undefined;
  if (email && email !== user.email) {
    const alreadyExists = await db.user.findUnique({ where: { email } });
    if (alreadyExists) return NextResponse.json({ error: "E-mail ja esta em uso." }, { status: 409 });
  }

  const userData = {
    ...(parsed.data.name ? { name: parsed.data.name } : {}),
    ...(email ? { email } : {}),
    ...(parsed.data.cpf !== undefined ? { cpf: parsed.data.cpf || "" } : {}),
    ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone || "" } : {}),
    ...(parsed.data.userStatus ? { status: parsed.data.userStatus } : {}),
    ...(parsed.data.password ? { passwordHash: await hashPassword(parsed.data.password), mustChangePassword: false } : {})
  };

  const tenantData =
    user.tenantId && user.role !== "ADMIN"
      ? {
          ...(parsed.data.name ? { name: parsed.data.name } : {}),
          ...(email ? { email } : {}),
          ...(parsed.data.cpf !== undefined ? { document: parsed.data.cpf || "" } : {}),
          ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone || "" } : {}),
          ...(parsed.data.tenantStatus ? { status: parsed.data.tenantStatus } : {}),
          ...(parsed.data.accessEndsAt !== undefined
            ? { accessEndsAt: parsed.data.accessEndsAt ? new Date(parsed.data.accessEndsAt) : null }
            : {})
        }
      : null;

  await db.$transaction([
    db.user.update({ where: { id }, data: userData }),
    ...(tenantData && user.tenantId ? [db.tenant.update({ where: { id: user.tenantId }, data: tenantData })] : [])
  ]);

  return NextResponse.json({ ok: true });
}
