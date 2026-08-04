import { NextResponse } from "next/server";
import { requireActiveApiUser } from "@/lib/api";
import { db } from "@/lib/db";
import { prepareQuoteData, QuoteDataError, quoteDetail, quoteInputSchema, quoteSummary } from "@/lib/quote-data";

export async function GET(request: Request) {
  const { user, response } = await requireActiveApiUser();
  if (response) return response;

  const search = new URL(request.url).searchParams.get("search")?.trim().slice(0, 100) || "";
  const quotes = await db.serviceQuote.findMany({
    where: {
      userId: user!.id,
      ...(search ? { OR: [{ clientName: { contains: search } }, { title: { contains: search } }] } : {})
    },
    orderBy: [{ quoteDate: "desc" }, { updatedAt: "desc" }],
    take: 100
  });

  return NextResponse.json({ quotes: quotes.map(quoteSummary) });
}

export async function POST(request: Request) {
  const { user, response } = await requireActiveApiUser();
  if (response) return response;

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 1_500_000) {
    return NextResponse.json({ error: "O orçamento excede o tamanho máximo permitido." }, { status: 413 });
  }

  const payload = await request.json().catch(() => null);
  const parsed = quoteInputSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados do orçamento inválidos." }, { status: 400 });
  }

  try {
    const data = await prepareQuoteData(user!, parsed.data);
    const quote = await db.serviceQuote.create({ data: { userId: user!.id, ...data } });
    return NextResponse.json({ quote: quoteDetail(quote) }, { status: 201 });
  } catch (error) {
    if (error instanceof QuoteDataError) return NextResponse.json({ error: error.message }, { status: 400 });
    throw error;
  }
}
