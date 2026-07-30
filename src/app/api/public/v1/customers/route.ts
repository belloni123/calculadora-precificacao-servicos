import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePublicApiKey } from "@/lib/public-api";
import { provisionCustomerAccess } from "@/lib/provisioning";
import { PASSWORD_POLICY_MESSAGE, isStrongPassword, normalizeEmail } from "@/lib/security";

const createCustomerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  cpf: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  accessEndsAt: z.string().optional().nullable(),
  password: z.string().refine(isStrongPassword, PASSWORD_POLICY_MESSAGE).optional().nullable(),
  sendEmail: z.boolean().optional()
});

export async function GET(request: Request) {
  const { response } = await requirePublicApiKey(request, "customers:read");
  if (response) return response;

  const { searchParams } = new URL(request.url);
  const email = searchParams.get("email");
  const take = Math.min(Math.max(Number(searchParams.get("limit") || 50), 1), 100);

  const users = await db.user.findMany({
    where: {
      role: "USER",
      ...(email ? { email: normalizeEmail(email) } : {})
    },
    include: { tenant: true },
    orderBy: { createdAt: "desc" },
    take: email ? 1 : take
  });

  return NextResponse.json({
    customers: users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      cpf: user.cpf,
      phone: user.phone,
      status: user.status,
      tenantStatus: user.tenant?.status || null,
      accessEndsAt: user.tenant?.accessEndsAt || null,
      createdAt: user.createdAt
    }))
  });
}

export async function POST(request: Request) {
  const { response } = await requirePublicApiKey(request, "customers:write");
  if (response) return response;

  const payload = await request.json().catch(() => null);
  const parsed = createCustomerSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json({ error: "Dados invalidos." }, { status: 400 });
  }

  const result = await provisionCustomerAccess({
    name: parsed.data.name,
    email: parsed.data.email,
    cpf: parsed.data.cpf,
    phone: parsed.data.phone,
    accessEndsAt: parsed.data.accessEndsAt ? new Date(parsed.data.accessEndsAt) : null,
    password: parsed.data.password,
    sendEmail: parsed.data.sendEmail
  });

  return NextResponse.json(
    {
      action: result.action,
      customer: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        status: result.user.status,
        tenantStatus: result.tenant.status,
        accessEndsAt: result.accessEndsAt
      },
      temporaryPassword: parsed.data.sendEmail === false || result.mailNote ? result.temporaryPassword : undefined,
      mailNote: result.mailNote
    },
    { status: result.action === "created" ? 201 : 200 }
  );
}
