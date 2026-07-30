import { NextResponse } from "next/server";
import { requireAdminApiUser } from "@/lib/api";
import { db } from "@/lib/db";

type Params = {
  params: Promise<{ id: string }>;
};

export async function DELETE(_request: Request, { params }: Params) {
  const { response } = await requireAdminApiUser();
  if (response) return response;

  const { id } = await params;
  await db.integrationApiKey.update({
    where: { id },
    data: { active: false }
  });

  return NextResponse.json({ ok: true });
}
