import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { sendWelcomeEmail } from "@/lib/mailer";
import { addYears, hashPassword, makeTemporaryPassword, normalizeEmail } from "@/lib/security";

export type ProvisionCustomerInput = {
  name?: string;
  email: string;
  cpf?: string | null;
  phone?: string | null;
  accessEndsAt?: Date | null;
  kiwifyCustomerId?: string | null;
  kiwifySubscriptionId?: string | null;
  password?: string | null;
  forceWelcomeEmail?: boolean;
  extendFromCurrentAccess?: boolean;
};

export async function provisionCustomerAccess(input: ProvisionCustomerInput) {
  const email = normalizeEmail(input.email);
  const existingTenant = await db.tenant.findUnique({ where: { email } });
  const existingUser = await db.user.findUnique({ where: { email } });
  const name = input.name?.trim() || existingUser?.name || existingTenant?.name || email.split("@")[0];
  const baseAccess =
    input.extendFromCurrentAccess && existingTenant?.accessEndsAt && existingTenant.accessEndsAt > new Date()
      ? existingTenant.accessEndsAt
      : new Date();
  const accessEndsAt = input.accessEndsAt && input.accessEndsAt > new Date() ? input.accessEndsAt : addYears(baseAccess, 1);
  const temporaryPassword = !existingUser || input.forceWelcomeEmail ? input.password || makeTemporaryPassword() : null;
  const temporaryPasswordHash = temporaryPassword ? await hashPassword(temporaryPassword) : null;

  const tenant = await db.tenant.upsert({
    where: { email },
    create: {
      name,
      email,
      document: input.cpf || "",
      phone: input.phone || "",
      status: "ACTIVE",
      accessStartsAt: new Date(),
      accessEndsAt,
      kiwifyCustomerId: input.kiwifyCustomerId || undefined,
      kiwifySubscriptionId: input.kiwifySubscriptionId || undefined,
      lastKiwifyEventAt: input.kiwifyCustomerId || input.kiwifySubscriptionId ? new Date() : undefined
    },
    update: {
      name,
      document: input.cpf || existingTenant?.document || "",
      phone: input.phone || existingTenant?.phone || "",
      status: "ACTIVE",
      accessEndsAt,
      kiwifyCustomerId: input.kiwifyCustomerId || existingTenant?.kiwifyCustomerId,
      kiwifySubscriptionId: input.kiwifySubscriptionId || existingTenant?.kiwifySubscriptionId,
      lastKiwifyEventAt: input.kiwifyCustomerId || input.kiwifySubscriptionId ? new Date() : existingTenant?.lastKiwifyEventAt
    }
  });

  const user = existingUser
    ? await db.user.update({
        where: { id: existingUser.id },
        data: {
          tenantId: tenant.id,
          name,
          cpf: input.cpf || existingUser.cpf || "",
          phone: input.phone || existingUser.phone || "",
          status: "ACTIVE",
          ...(temporaryPasswordHash
            ? { passwordHash: temporaryPasswordHash, mustChangePassword: true }
            : {})
        }
      })
    : await db.user.create({
        data: {
          tenantId: tenant.id,
          email,
          name,
          cpf: input.cpf || "",
          phone: input.phone || "",
          passwordHash: temporaryPasswordHash!,
          status: "ACTIVE",
          mustChangePassword: true
        }
      });

  let mailNote: string | null = null;
  if (temporaryPassword) {
    const result = await sendWelcomeEmail({
      to: user.email,
      name: user.name,
      password: temporaryPassword
    }).catch((error) => ({ sent: false, reason: String(error) }));
    if (!result.sent) mailNote = result.reason || "E-mail não enviado.";
  }

  return {
    action: existingUser ? "reactivated" : "created",
    tenant,
    user,
    temporaryPassword,
    accessEndsAt,
    mailNote
  };
}

export async function blockCustomerAccess(input: {
  email?: string | null;
  customerId?: string | null;
  subscriptionId?: string | null;
  status?: "BLOCKED" | "EXPIRED";
}) {
  const clauses = [
    input.email ? { email: normalizeEmail(input.email) } : null,
    input.customerId ? { kiwifyCustomerId: input.customerId } : null,
    input.subscriptionId ? { kiwifySubscriptionId: input.subscriptionId } : null
  ].filter(Boolean) as Prisma.TenantWhereInput[];

  const tenant = clauses.length ? await db.tenant.findFirst({ where: { OR: clauses } }) : null;
  if (!tenant) return { tenant: null };

  await db.$transaction([
    db.tenant.update({
      where: { id: tenant.id },
      data: {
        status: input.status || "BLOCKED",
        lastKiwifyEventAt: new Date()
      }
    }),
    db.user.updateMany({
      where: { tenantId: tenant.id, role: "USER" },
      data: { status: "BLOCKED" }
    })
  ]);

  return { tenant };
}
