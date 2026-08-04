import { NextResponse } from "next/server";
import { requireActiveApiUser } from "@/lib/api";
import { db } from "@/lib/db";
import { prepareQuoteData, QuoteDataError, quoteDetail, quoteInputSchema } from "@/lib/quote-data";

type Params = {
  params: Promise<{ id: string }>;
};

async function ownedQuote(id: string, userId: string) {
  return db.serviceQuote.findFirst({ where: { id, userId } });
}

export async function GET(_request: Request, { params }: Params) {
  const { user, response } = await requireActiveApiUser();
  if (response) return response;

  const { id } = await params;
  const quote = await ownedQuote(id, user!.id);
  if (!quote) return NextResponse.json({ error: "Orçamento não encontrado." }, { status: 404 });
  return NextResponse.json({ quote: quoteDetail(quote) });
}

export async function PUT(request: Request, { params }: Params) {
  const { user, response } = await requireActiveApiUser();
  if (response) return response;

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 1_500_000) {
    return NextResponse.json({ error: "O orçamento excede o tamanho máximo permitido." }, { status: 413 });
  }

  const { id } = await params;
  const current = await ownedQuote(id, user!.id);
  if (!current) return NextResponse.json({ error: "Orçamento não encontrado." }, { status: 404 });

  const payload = await request.json().catch(() => null);
  const parsed = quoteInputSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados do orçamento inválidos." }, { status: 400 });
  }

  try {
    const data = await prepareQuoteData(user!, parsed.data);
    const quote = await db.serviceQuote.update({ where: { id }, data });
    return NextResponse.json({ quote: quoteDetail(quote) });
  } catch (error) {
    if (error instanceof QuoteDataError) return NextResponse.json({ error: error.message }, { status: 400 });
    throw error;
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { user, response } = await requireActiveApiUser();
  if (response) return response;

  const { id } = await params;
  const quote = await ownedQuote(id, user!.id);
  if (!quote) return NextResponse.json({ error: "Orçamento não encontrado." }, { status: 404 });

  await db.serviceQuote.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
