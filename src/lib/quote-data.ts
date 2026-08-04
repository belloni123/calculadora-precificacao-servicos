import "server-only";

import type { ServiceQuote } from "@prisma/client";
import { z } from "zod";
import type { CurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

const categorySchema = z.enum([
  "mao_obra_propria",
  "mao_obra_terceirizada",
  "almoxarifado",
  "material",
  "ferramenta",
  "deslocamento",
  "fixo_rateado",
  "outro"
]);

const variableSchema = z.object({
  id: z.string().max(40),
  label: z.string().trim().min(1).max(100),
  pct: z.number().min(0).max(100)
});

const costSchema = z.object({
  id: z.string().max(40),
  category: categorySchema,
  description: z.string().trim().max(160),
  mode: z.enum(["valor", "horas"]),
  hours: z.number().min(0).max(100000),
  hourlyRate: z.number().min(0).max(100000000),
  value: z.number().min(0).max(1000000000),
  stockItemId: z.string().max(80).optional(),
  quantityUsed: z.number().min(0).max(100000000).optional()
});

const imageSchema = z
  .string()
  .max(1_300_000, "A imagem deve ter no máximo 900 KB.")
  .regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Formato de imagem inválido.")
  .optional()
  .nullable();

export const quoteInputSchema = z.object({
  clientName: z.string().trim().min(2).max(120),
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(1000).optional().nullable(),
  quoteDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  imageData: imageSchema,
  margin: z.number().min(0).max(99),
  variables: z.array(variableSchema).max(30),
  costs: z.array(costSchema).min(1).max(100),
  discountType: z.enum(["NONE", "PERCENTAGE", "FIXED"]).default("NONE"),
  discountValue: z.number().min(0).max(1000000000).default(0),
  targetPrice: z.number().min(0).max(1000000000).optional().nullable()
});

export type QuoteInput = z.infer<typeof quoteInputSchema>;

export type StoredQuoteCost = QuoteInput["costs"][number] & {
  stockItemName?: string;
  stockBaseUnit?: string;
  calculatedValue: number;
};

export class QuoteDataError extends Error {}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function parseQuoteDate(value: string) {
  const date = new Date(`${value}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) throw new QuoteDataError("Data do orçamento inválida.");
  return date;
}

function stockUnit(item: { purchaseUnit: string; packageQuantity: number; packagePrice: number }) {
  const unitMap: Record<string, { factor: number; base: string }> = {
    L: { factor: 1000, base: "ml" },
    ml: { factor: 1, base: "ml" },
    kg: { factor: 1000, base: "g" },
    g: { factor: 1, base: "g" },
    m: { factor: 100, base: "cm" },
    cm: { factor: 1, base: "cm" },
    un: { factor: 1, base: "un" }
  };
  const unit = unitMap[item.purchaseUnit] || unitMap.un;
  const baseQuantity = item.packageQuantity * unit.factor;
  return {
    base: unit.base,
    cost: baseQuantity > 0 ? item.packagePrice / baseQuantity : 0
  };
}

export async function prepareQuoteData(user: CurrentUser, input: QuoteInput) {
  const stockIds = [...new Set(input.costs.flatMap((cost) => (cost.category === "almoxarifado" && cost.stockItemId ? [cost.stockItemId] : [])))];
  const stockItems = stockIds.length && user.tenantId
    ? await db.stockItem.findMany({ where: { id: { in: stockIds }, tenantId: user.tenantId } })
    : [];
  const stockById = new Map(stockItems.map((item) => [item.id, item]));

  if (stockItems.length !== stockIds.length) {
    throw new QuoteDataError("Um material do orçamento não pertence ao seu almoxarifado.");
  }

  const costs: StoredQuoteCost[] = input.costs.map((cost) => {
    if (cost.category === "almoxarifado") {
      const item = cost.stockItemId ? stockById.get(cost.stockItemId) : null;
      if (!item) throw new QuoteDataError("Selecione um material válido do almoxarifado.");
      const unit = stockUnit(item);
      return {
        ...cost,
        description: item.name,
        stockItemName: item.name,
        stockBaseUnit: unit.base,
        calculatedValue: roundMoney(Number(cost.quantityUsed || 0) * unit.cost)
      };
    }

    const calculatedValue = cost.mode === "horas" ? cost.hours * cost.hourlyRate : cost.value;
    return { ...cost, calculatedValue: roundMoney(calculatedValue) };
  });

  const variablePct = input.variables.reduce((sum, variable) => sum + variable.pct, 0);
  const denominator = 1 - (input.margin + variablePct) / 100;
  if (denominator <= 0) throw new QuoteDataError("Margem e variáveis precisam somar menos de 100%.");

  const totalCost = roundMoney(costs.reduce((sum, cost) => sum + cost.calculatedValue, 0));
  if (totalCost <= 0) throw new QuoteDataError("Informe pelo menos um custo maior que zero.");

  const grossPrice = roundMoney(totalCost / denominator);
  if (input.discountType === "PERCENTAGE" && input.discountValue > 100) {
    throw new QuoteDataError("O desconto percentual não pode ser maior que 100%.");
  }
  if (input.discountType === "FIXED" && input.discountValue > grossPrice) {
    throw new QuoteDataError("O desconto fixo não pode ser maior que o preço bruto.");
  }

  const discountAmount = roundMoney(
    input.discountType === "PERCENTAGE"
      ? grossPrice * (input.discountValue / 100)
      : input.discountType === "FIXED"
        ? input.discountValue
        : 0
  );
  const finalPrice = roundMoney(Math.max(grossPrice - discountAmount, 0));
  const variableAmount = roundMoney(finalPrice * (variablePct / 100));
  const profit = roundMoney(finalPrice - totalCost - variableAmount);

  return {
    clientName: input.clientName,
    title: input.title,
    description: input.description?.trim() || "",
    quoteDate: parseQuoteDate(input.quoteDate),
    imageData: input.imageData || null,
    margin: input.margin,
    variablePct,
    totalCost,
    grossPrice,
    discountType: input.discountValue > 0 ? input.discountType : "NONE",
    discountValue: input.discountValue > 0 ? input.discountValue : 0,
    discountAmount,
    variableAmount,
    profit,
    finalPrice,
    targetPrice: input.targetPrice && input.targetPrice > 0 ? input.targetPrice : null,
    variablesJson: JSON.stringify(input.variables),
    costsJson: JSON.stringify(costs)
  };
}

function safeJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function quoteSummary(quote: ServiceQuote) {
  const discountType: "NONE" | "PERCENTAGE" | "FIXED" =
    quote.discountType === "PERCENTAGE" || quote.discountType === "FIXED" ? quote.discountType : "NONE";
  return {
    id: quote.id,
    clientName: quote.clientName,
    title: quote.title,
    description: quote.description,
    quoteDate: quote.quoteDate.toISOString(),
    finalPrice: quote.finalPrice,
    grossPrice: quote.grossPrice || quote.finalPrice,
    discountType,
    discountValue: quote.discountValue,
    discountAmount: quote.discountAmount,
    totalCost: quote.totalCost,
    margin: quote.margin,
    updatedAt: quote.updatedAt.toISOString(),
    hasImage: Boolean(quote.imageData)
  };
}

export function quoteDetail(quote: ServiceQuote) {
  return {
    ...quoteSummary(quote),
    imageData: quote.imageData,
    variablePct: quote.variablePct,
    variableAmount: quote.variableAmount,
    profit: quote.profit,
    targetPrice: quote.targetPrice,
    variables: safeJson<QuoteInput["variables"]>(quote.variablesJson, []),
    costs: safeJson<StoredQuoteCost[]>(quote.costsJson, []),
    createdAt: quote.createdAt.toISOString()
  };
}
