import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { requireAdminApiUser } from "@/lib/api";
import { db } from "@/lib/db";
import { sendWelcomeEmail } from "@/lib/mailer";
import { PASSWORD_POLICY_MESSAGE, hashPassword, isStrongPassword, makeTemporaryPassword, normalizeEmail } from "@/lib/security";

const USERS_PAGE_SIZE = 100;
type AdminUserWithTenant = Prisma.UserGetPayload<{ include: { tenant: true } }>;

const createUserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  role: z.enum(["ADMIN", "USER"]).default("USER"),
  cpf: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  accessEndsAt: z.string().optional().nullable(),
  password: z.string().refine(isStrongPassword, PASSWORD_POLICY_MESSAGE).optional().nullable(),
  sendEmail: z.boolean().optional(),
  freeAccess: z.boolean().optional()
});

function userSearchWhere(
  query: string,
  filters: { role?: "ADMIN" | "USER"; status?: "ACTIVE" | "BLOCKED" | "PENDING"; tenantStatus?: "ACTIVE" | "BLOCKED" | "EXPIRED" | "PENDING" }
): Prisma.UserWhereInput {
  const conditions: Prisma.UserWhereInput[] = [];
  if (query) {
    conditions.push({
      OR: [
        { name: { contains: query } },
        { email: { contains: query } },
        { cpf: { contains: query } },
        { phone: { contains: query } },
        { tenant: { is: { name: { contains: query } } } },
        { tenant: { is: { email: { contains: query } } } },
        { tenant: { is: { document: { contains: query } } } },
        { tenant: { is: { phone: { contains: query } } } }
      ]
    });
  }
  if (filters.role) conditions.push({ role: filters.role });
  if (filters.status) conditions.push({ status: filters.status });
  if (filters.tenantStatus) {
    conditions.push({ role: "USER" }, { tenant: { is: { status: filters.tenantStatus } } });
  }
  return conditions.length ? { AND: conditions } : {};
}

function serializeAdminUser(user: AdminUserWithTenant) {
  return {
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
  };
}

export async function GET(request: Request) {
  const { response } = await requireAdminApiUser();
  if (response) return response;

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") || "").trim().slice(0, 120);
  const role = z.enum(["ADMIN", "USER"]).safeParse(searchParams.get("role")).data;
  const status = z.enum(["ACTIVE", "BLOCKED", "PENDING"]).safeParse(searchParams.get("status")).data;
  const tenantStatus = z
    .enum(["ACTIVE", "BLOCKED", "EXPIRED", "PENDING"])
    .safeParse(searchParams.get("tenantStatus")).data;
  const where = userSearchWhere(query, { role, status, tenantStatus });
  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      include: { tenant: true },
      orderBy: [{ role: "asc" }, { createdAt: "desc" }],
      take: USERS_PAGE_SIZE
    }),
    db.user.count({ where })
  ]);

  return NextResponse.json({
    users: users.map(serializeAdminUser),
    total,
    limit: USERS_PAGE_SIZE,
    q: query,
    filters: { role: role || "", status: status || "", tenantStatus: tenantStatus || "" }
  });
}

export async function POST(request: Request) {
  const { response } = await requireAdminApiUser();
  if (response) return response;

  const payload = await request.json().catch(() => null);
  const parsed = createUserSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  }

  const email = normalizeEmail(parsed.data.email);
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: "Já existe um usuário com este e-mail." }, { status: 409 });
  }

  const password = parsed.data.password || makeTemporaryPassword();
  const accessEndsAt =
    parsed.data.role === "ADMIN"
      ? null
      : parsed.data.accessEndsAt
        ? new Date(parsed.data.accessEndsAt)
        : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  const passwordHash = await hashPassword(password);

  const user = await db.$transaction(async (transaction) => {
    const tenant = await transaction.tenant.create({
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

    return transaction.user.create({
      data: {
        tenantId: tenant.id,
        email,
        name: parsed.data.name,
        cpf: parsed.data.cpf || "",
        phone: parsed.data.phone || "",
        passwordHash,
        role: parsed.data.role,
        status: "ACTIVE",
        mustChangePassword: true
      }
    });
  });

  let mailNote: string | null = null;
  if (parsed.data.sendEmail !== false) {
    const result = await sendWelcomeEmail({ to: user.email, name: user.name, password }).catch((error) => ({
      sent: false,
      reason: String(error)
    }));
    if (!result.sent) mailNote = result.reason || "E-mail não enviado.";
  }

  return NextResponse.json(
    {
      user: { id: user.id, email: user.email, role: user.role },
      temporaryPassword: parsed.data.sendEmail === false || mailNote ? password : undefined,
      mailNote
    },
    { status: 201 }
  );
}
