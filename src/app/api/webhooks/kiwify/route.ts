import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseKiwifyPayload, validateKiwifyToken } from "@/lib/kiwify";
import { blockCustomerAccess, provisionCustomerAccess } from "@/lib/provisioning";
import { getSettings } from "@/lib/settings";
import { normalizeEmail } from "@/lib/security";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  let payload: unknown;

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "JSON invalido." }, { status: 400 });
  }

  const settings = await getSettings();
  const expectedToken = String(settings["kiwify.webhookToken"] || "");
  const headerToken =
    request.headers.get("x-kiwify-token") ||
    request.headers.get("x-webhook-token") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  if (!validateKiwifyToken(payload, expectedToken, headerToken)) {
    return NextResponse.json({ error: "Token de webhook invalido." }, { status: 401 });
  }

  const parsed = parseKiwifyPayload(payload, rawBody);
  const existing = await db.webhookEvent.findUnique({ where: { eventId: parsed.eventId } });

  if (existing?.status === "PROCESSED" || existing?.status === "IGNORED") {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  const event =
    existing ||
    (await db.webhookEvent.create({
      data: {
        eventId: parsed.eventId,
        eventType: parsed.eventType,
        orderId: parsed.orderId,
        customerEmail: parsed.email ? normalizeEmail(parsed.email) : null,
        payload: rawBody
      }
    }));

  try {
    if (parsed.action === "ignore") {
      await db.webhookEvent.update({
        where: { id: event.id },
        data: { status: "IGNORED", processedAt: new Date() }
      });
      return NextResponse.json({ ok: true, ignored: true, eventType: parsed.eventType });
    }

    if (parsed.action === "block") {
      const { tenant } = await blockCustomerAccess({
        email: parsed.email,
        customerId: parsed.customerId,
        subscriptionId: parsed.subscriptionId,
        status: parsed.eventType === "subscription_late" ? "EXPIRED" : "BLOCKED"
      });

      await db.webhookEvent.update({
        where: { id: event.id },
        data: { status: "PROCESSED", processedAt: new Date(), error: tenant ? null : "Tenant nao encontrado para bloqueio." }
      });

      return NextResponse.json({ ok: true, action: "blocked", foundTenant: Boolean(tenant) });
    }

    if (!parsed.email) {
      await db.webhookEvent.update({
        where: { id: event.id },
        data: { status: "FAILED", processedAt: new Date(), error: "E-mail do cliente nao encontrado no payload." }
      });
      return NextResponse.json({ error: "E-mail do cliente nao encontrado." }, { status: 422 });
    }

    const email = normalizeEmail(parsed.email);
    const result = await provisionCustomerAccess({
      email,
      name: parsed.name,
      cpf: parsed.document,
      phone: parsed.phone,
      accessEndsAt: parsed.accessEndsAt,
      kiwifyCustomerId: parsed.customerId,
      kiwifySubscriptionId: parsed.subscriptionId,
      extendFromCurrentAccess: parsed.eventType === "subscription_renewed"
    });

    await db.webhookEvent.update({
      where: { id: event.id },
      data: {
        status: "PROCESSED",
        processedAt: new Date(),
        error: result.mailNote
      }
    });

    return NextResponse.json({
      ok: true,
      action: result.action,
      accessEndsAt: result.accessEndsAt
    });
  } catch (error) {
    await db.webhookEvent.update({
      where: { id: event.id },
      data: {
        status: "FAILED",
        processedAt: new Date(),
        error: error instanceof Error ? error.message : "Erro desconhecido."
      }
    });
    return NextResponse.json({ error: "Falha ao processar webhook." }, { status: 500 });
  }
}
