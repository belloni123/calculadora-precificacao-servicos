import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePublicApiKey } from "@/lib/public-api";
import { provisionCustomerAccess } from "@/lib/provisioning";

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  cpf: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  accessEndsAt: z.string().optional().nullable(),
  status: z.enum(["ACTIVE", "BLOCKED", "EXPIRED"]).optional(),
  sendEmail: z.boolean().optional()
});

type Params = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, { params }: Params) {
  const { response } = await requirePublicApiKey(request, "customers:read");
  if (response) return response;

  const { id } = await params;
  const user = await db.user.findFirst({
    where: { id, role: "USER" },
    include: { tenant: true }
  });

  if (!user) return NextResponse.json({ error: "Cliente nao encontrado." }, { status: 404 });

  return NextResponse.json({
    customer: {
      id: user.id,
      name: user.name,
      email: user.email,
      cpf: user.cpf,
      phone: user.phone,
      status: user.status,
      tenantStatus: user.tenant?.status || null,
      accessEndsAt: user.tenant?.accessEndsAt || null,
      createdAt: user.createdAt
    }
  });
}

export async function PATCH(request: Request, { params }: Params) {
  const { response } = await requirePublicApiKey(request, "customers:write");
  if (response) return response;

  const { id } = await params;
  const payload = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json({ error: "Dados invalidos." }, { status: 400 });
  }

  const user = await db.user.findFirst({
    where: { id, role: "USER" },
    include: { tenant: true }
  });
  if (!user) return NextResponse.json({ error: "Cliente nao encontrado." }, { status: 404 });

  if (parsed.data.status && parsed.data.status !== "ACTIVE") {
    await db.$transaction([
      db.user.update({ where: { id: user.id }, data: { status: "BLOCKED" } }),
      ...(user.tenantId
        ? [
            db.tenant.update({
              where: { id: user.tenantId },
              data: { status: parsed.data.status }
            })
          ]
        : [])
    ]);
    return NextResponse.json({ ok: true, action: "blocked" });
  }

  const result = await provisionCustomerAccess({
    name: parsed.data.name || user.name,
    email: user.email,
    cpf: parsed.data.cpf ?? user.cpf,
    phone: parsed.data.phone ?? user.phone,
    accessEndsAt: parsed.data.accessEndsAt ? new Date(parsed.data.accessEndsAt) : user.tenant?.accessEndsAt || null,
    sendEmail: parsed.data.sendEmail
  });

  return NextResponse.json({
    ok: true,
    action: result.action,
    customer: {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
      status: result.user.status,
      tenantStatus: result.tenant.status,
      accessEndsAt: result.accessEndsAt
    }
  });
}
