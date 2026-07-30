import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveApiUser } from "@/lib/api";
import { db } from "@/lib/db";

const stockSchema = z.object({
  sku: z.string().optional().nullable(),
  name: z.string().min(1),
  purchaseUnit: z.enum(["L", "ml", "kg", "g", "m", "cm", "un"]),
  packageQuantity: z.number().positive(),
  packagePrice: z.number().min(0)
});

type Params = {
  params: Promise<{ id: string }>;
};

export async function PUT(request: Request, { params }: Params) {
  const { user, response } = await requireActiveApiUser();
  if (response) return response;
  if (!user?.tenantId) return NextResponse.json({ error: "Tenant nao encontrado." }, { status: 403 });

  const { id } = await params;
  const payload = await request.json().catch(() => null);
  const parsed = stockSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json({ error: "Dados do material invalidos." }, { status: 400 });
  }

  const exists = await db.stockItem.findFirst({ where: { id, tenantId: user.tenantId } });
  if (!exists) return NextResponse.json({ error: "Material nao encontrado." }, { status: 404 });

  const item = await db.stockItem.update({
    where: { id },
    data: {
      sku: parsed.data.sku || "",
      name: parsed.data.name,
      purchaseUnit: parsed.data.purchaseUnit,
      packageQuantity: parsed.data.packageQuantity,
      packagePrice: parsed.data.packagePrice
    }
  });

  return NextResponse.json({ item });
}

export async function DELETE(_request: Request, { params }: Params) {
  const { user, response } = await requireActiveApiUser();
  if (response) return response;
  if (!user?.tenantId) return NextResponse.json({ error: "Tenant nao encontrado." }, { status: 403 });

  const { id } = await params;
  const exists = await db.stockItem.findFirst({ where: { id, tenantId: user.tenantId } });
  if (!exists) return NextResponse.json({ error: "Material nao encontrado." }, { status: 404 });

  await db.stockItem.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
