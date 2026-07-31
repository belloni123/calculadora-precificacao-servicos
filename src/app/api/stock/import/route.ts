import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveApiUser } from "@/lib/api";
import { db } from "@/lib/db";

const stockImportSchema = z.object({
  items: z
    .array(
      z.object({
        sku: z.string().trim().max(120).optional().nullable(),
        name: z.string().trim().min(1).max(240),
        purchaseUnit: z.enum(["L", "ml", "kg", "g", "m", "cm", "un"]),
        packageQuantity: z.number().positive().finite(),
        packagePrice: z.number().min(0).finite()
      })
    )
    .min(1)
    .max(500)
});

export async function POST(request: Request) {
  const { user, response } = await requireActiveApiUser();
  if (response) return response;
  if (!user?.tenantId) return NextResponse.json({ error: "Conta não encontrada." }, { status: 403 });

  const payload = await request.json().catch(() => null);
  const parsed = stockImportSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Os produtos da planilha são inválidos." },
      { status: 400 }
    );
  }

  const importedSkus = parsed.data.items.map((item) => item.sku?.toLowerCase()).filter((sku): sku is string => Boolean(sku));
  if (new Set(importedSkus).size !== importedSkus.length) {
    return NextResponse.json({ error: "A planilha contém códigos repetidos." }, { status: 409 });
  }

  if (importedSkus.length) {
    const existingSkus = await db.stockItem.findMany({
      where: { tenantId: user.tenantId },
      select: { sku: true }
    });
    const importedSkuSet = new Set(importedSkus);
    const existingSku = existingSkus.find((item) => item.sku && importedSkuSet.has(item.sku.toLowerCase()));
    if (existingSku) {
      return NextResponse.json({ error: `O código ${existingSku.sku} já está cadastrado.` }, { status: 409 });
    }
  }

  const items = await db.$transaction(
    parsed.data.items.map((item) =>
      db.stockItem.create({
        data: {
          tenantId: user.tenantId!,
          sku: item.sku || "",
          name: item.name,
          purchaseUnit: item.purchaseUnit,
          packageQuantity: item.packageQuantity,
          packagePrice: item.packagePrice
        }
      })
    )
  );

  return NextResponse.json({ items }, { status: 201 });
}
