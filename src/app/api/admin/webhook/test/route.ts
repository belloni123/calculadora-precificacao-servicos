import { NextResponse } from "next/server";
import { requireAdminApiUser } from "@/lib/api";
import { getSettings } from "@/lib/settings";

export async function POST() {
  const { response } = await requireAdminApiUser();
  if (response) return response;

  const settings = await getSettings();
  const base = String(settings["app.domain"] || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const endpoint = `${base}/api/webhooks/kiwify`;
  const token = String(settings["kiwify.webhookToken"] || "");

  if (!token) {
    return NextResponse.json({ error: "Gere um token de webhook antes de testar." }, { status: 400 });
  }

  const testEmail = `teste.webhook.${Date.now()}@example.com`;
  const result = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-kiwify-token": token
    },
    body: JSON.stringify({
      event: "compra_aprovada",
      order_id: `teste-${Date.now()}`,
      customer: {
        name: "Cliente Teste Webhook",
        email: testEmail,
        cpf: "00000000000"
      },
      subscription: {
        id: `sub-teste-${Date.now()}`
      }
    })
  });

  const data = await result.json().catch(() => ({}));
  return NextResponse.json({ ok: result.ok, status: result.status, response: data, testEmail }, { status: result.ok ? 200 : 502 });
}
