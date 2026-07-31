import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiUser } from "@/lib/api";
import { deleteUsersSafely, updateUsersInBulk } from "@/lib/admin-user-management";

const idsSchema = z.array(z.string().min(1)).min(1).max(100);
const updateSchema = z.object({
  ids: idsSchema,
  userStatus: z.enum(["ACTIVE", "BLOCKED", "PENDING"]).optional(),
  tenantStatus: z.enum(["ACTIVE", "BLOCKED", "EXPIRED", "PENDING"]).optional()
});
const deleteSchema = z.object({ ids: idsSchema });

export async function PATCH(request: Request) {
  const { user, response } = await requireAdminApiUser();
  if (response) return response;

  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Alteração em lote inválida." }, { status: 400 });

  const result = await updateUsersInBulk(parsed.data.ids, user!.id, {
    userStatus: parsed.data.userStatus,
    tenantStatus: parsed.data.tenantStatus
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });

  return NextResponse.json({ ok: true, updated: result.updated });
}

export async function DELETE(request: Request) {
  const { user, response } = await requireAdminApiUser();
  if (response) return response;

  const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Exclusão em lote inválida." }, { status: 400 });

  const result = await deleteUsersSafely(parsed.data.ids, user!.id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });

  return NextResponse.json({ ok: true, deleted: result.deleted });
}
