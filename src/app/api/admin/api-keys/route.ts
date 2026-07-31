import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiUser } from "@/lib/api";
import { db } from "@/lib/db";
import { hashToken, makeToken } from "@/lib/security";

const schema = z.object({
  name: z.string().min(1),
  scopes: z.array(z.enum(["customers:read", "customers:write"])).min(1).optional()
});

export async function GET() {
  const { response } = await requireAdminApiUser();
  if (response) return response;

  const keys = await db.integrationApiKey.findMany({
    orderBy: { createdAt: "desc" }
  });

  return NextResponse.json({
    keys: keys.map((key) => ({
      id: key.id,
      name: key.name,
      prefix: key.prefix,
      scopes: key.scopes.split(","),
      active: key.active,
      lastUsedAt: key.lastUsedAt,
      createdAt: key.createdAt
    }))
  });
}

export async function POST(request: Request) {
  const { response } = await requireAdminApiUser();
  if (response) return response;

  const payload = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });

  const token = `b16_${makeToken(28)}`;
  const prefix = token.slice(0, 12);
  const apiKey = await db.integrationApiKey.create({
    data: {
      name: parsed.data.name,
      prefix,
      tokenHash: hashToken(token),
      scopes: (parsed.data.scopes || ["customers:read", "customers:write"]).join(",")
    }
  });

  return NextResponse.json(
    {
      token,
      key: {
        id: apiKey.id,
        name: apiKey.name,
        prefix: apiKey.prefix,
        scopes: apiKey.scopes.split(","),
        active: apiKey.active,
        lastUsedAt: apiKey.lastUsedAt,
        createdAt: apiKey.createdAt
      }
    },
    { status: 201 }
  );
}
