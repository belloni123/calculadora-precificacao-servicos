import "server-only";

import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

type DeleteUsersResult =
  | { ok: true; deleted: number }
  | { ok: false; status: number; error: string };

export async function deleteUsersSafely(ids: string[], currentUserId: string): Promise<DeleteUsersResult> {
  const uniqueIds = [...new Set(ids)];
  if (!uniqueIds.length) return { ok: false, status: 400, error: "Selecione pelo menos um usuário." };
  if (uniqueIds.includes(currentUserId)) {
    return { ok: false, status: 400, error: "Você não pode excluir a própria conta." };
  }

  return db.$transaction(async (transaction) => {
    const users = await transaction.user.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, role: true, tenantId: true }
    });
    if (!users.length) return { ok: false as const, status: 404, error: "Nenhum usuário foi encontrado." };

    if (users.some((user) => user.role === "ADMIN")) {
      const remainingAdmins = await transaction.user.count({
        where: { role: "ADMIN", id: { notIn: users.map((user) => user.id) } }
      });
      if (remainingAdmins < 1) {
        return { ok: false as const, status: 400, error: "O sistema precisa manter pelo menos um administrador." };
      }
    }

    const tenantIds = [...new Set(users.map((user) => user.tenantId).filter((id): id is string => Boolean(id)))];
    await transaction.user.deleteMany({ where: { id: { in: users.map((user) => user.id) } } });

    if (tenantIds.length) {
      const tenantsStillUsed = await transaction.user.findMany({
        where: { tenantId: { in: tenantIds } },
        select: { tenantId: true },
        distinct: ["tenantId"]
      });
      const usedIds = new Set(tenantsStillUsed.map((user) => user.tenantId).filter(Boolean));
      const emptyTenantIds = tenantIds.filter((tenantId) => !usedIds.has(tenantId));
      if (emptyTenantIds.length) {
        await transaction.tenant.deleteMany({ where: { id: { in: emptyTenantIds } } });
      }
    }

    return { ok: true as const, deleted: users.length };
  });
}

export async function updateUsersInBulk(
  ids: string[],
  currentUserId: string,
  input: { userStatus?: "ACTIVE" | "BLOCKED" | "PENDING"; tenantStatus?: "ACTIVE" | "BLOCKED" | "EXPIRED" | "PENDING" }
) {
  const uniqueIds = [...new Set(ids)];
  if (!uniqueIds.length) return { ok: false as const, status: 400, error: "Selecione pelo menos um usuário." };
  if (!input.userStatus && !input.tenantStatus) {
    return { ok: false as const, status: 400, error: "Escolha pelo menos uma alteração." };
  }
  if (uniqueIds.includes(currentUserId) && input.userStatus && input.userStatus !== "ACTIVE") {
    return { ok: false as const, status: 400, error: "Você não pode bloquear ou deixar pendente a própria conta." };
  }

  const users = await db.user.findMany({
    where: { id: { in: uniqueIds } },
    select: { id: true, role: true, status: true, tenantId: true }
  });
  if (!users.length) return { ok: false as const, status: 404, error: "Nenhum usuário foi encontrado." };

  if (input.userStatus && input.userStatus !== "ACTIVE") {
    const selectedAdmins = users.filter((user) => user.role === "ADMIN" && user.status === "ACTIVE").length;
    if (selectedAdmins) {
      const adminCount = await db.user.count({ where: { role: "ADMIN", status: "ACTIVE" } });
      if (adminCount - selectedAdmins < 1) {
        return { ok: false as const, status: 400, error: "O sistema precisa manter pelo menos um administrador ativo." };
      }
    }
  }

  const userTenantIds = [
    ...new Set(
      users
        .filter((user) => user.role === "USER")
        .map((user) => user.tenantId)
        .filter((id): id is string => Boolean(id))
    )
  ];
  const operations: Prisma.PrismaPromise<unknown>[] = [];

  if (input.userStatus) {
    operations.push(
      db.user.updateMany({
        where: { id: { in: users.map((user) => user.id) } },
        data: { status: input.userStatus }
      })
    );
  }
  if (input.tenantStatus && userTenantIds.length) {
    operations.push(
      db.tenant.updateMany({
        where: { id: { in: userTenantIds } },
        data: { status: input.tenantStatus }
      })
    );
  }

  await db.$transaction(operations);
  return { ok: true as const, updated: users.length };
}
