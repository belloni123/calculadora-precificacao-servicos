import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/security";

export async function requirePublicApiKey(request: Request, scope: "customers:read" | "customers:write") {
  const auth = request.headers.get("authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();

  if (!token) {
    return { apiKey: null, response: NextResponse.json({ error: "API key ausente." }, { status: 401 }) };
  }

  const apiKey = await db.integrationApiKey.findUnique({
    where: { tokenHash: hashToken(token) }
  });

  if (!apiKey || !apiKey.active) {
    return { apiKey: null, response: NextResponse.json({ error: "Chave de API inválida." }, { status: 401 }) };
  }

  const scopes = new Set(apiKey.scopes.split(",").map((item) => item.trim()));
  if (!scopes.has(scope)) {
    return { apiKey: null, response: NextResponse.json({ error: "Escopo insuficiente." }, { status: 403 }) };
  }

  await db.integrationApiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() }
  });

  return { apiKey, response: null };
}
