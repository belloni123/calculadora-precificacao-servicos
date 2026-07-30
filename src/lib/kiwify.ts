import { addYears, stableHash } from "@/lib/security";
import { safeCompare } from "@/lib/security";

export type ParsedKiwifyEvent = {
  eventId: string;
  eventType: string;
  orderId?: string;
  customerId?: string;
  subscriptionId?: string;
  productId?: string;
  productName?: string;
  email?: string;
  name?: string;
  document?: string;
  phone?: string;
  accessEndsAt?: Date;
  action: "activate" | "block" | "ignore";
};

const activationEvents = new Set([
  "compra_aprovada",
  "subscription_renewed",
  "approved",
  "paid",
  "order_approved",
  "sale_approved"
]);

const blockingEvents = new Set([
  "subscription_canceled",
  "subscription_late",
  "compra_reembolsada",
  "chargeback",
  "canceled",
  "cancelled",
  "refunded",
  "late"
]);

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function readPath(input: unknown, path: string): unknown {
  const parts = path.split(".");
  let current = input;
  for (const part of parts) {
    const record = asRecord(current);
    if (!record) return undefined;
    const key = Object.keys(record).find((candidate) => candidate.toLowerCase() === part.toLowerCase());
    current = key ? record[key] : undefined;
  }
  return current;
}

function firstString(input: unknown, paths: string[]) {
  for (const path of paths) {
    const value = readPath(input, path);
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return undefined;
}

function deepFind(input: unknown, names: string[]): string | undefined {
  const wanted = new Set(names.map((name) => name.toLowerCase()));
  const stack = [input];

  while (stack.length) {
    const current = stack.shift();
    const record = asRecord(current);
    if (!record) continue;

    for (const [key, value] of Object.entries(record)) {
      if (wanted.has(key.toLowerCase())) {
        if (typeof value === "string" && value.trim()) return value.trim();
        if (typeof value === "number") return String(value);
      }
      if (value && typeof value === "object") stack.push(value);
    }
  }

  return undefined;
}

function firstDate(input: unknown, paths: string[]) {
  for (const path of paths) {
    const value = readPath(input, path);
    if (typeof value === "string" || typeof value === "number") {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) return date;
    }
  }
  return undefined;
}

function normalizeEvent(value: string | undefined) {
  return (value || "unknown").trim().toLowerCase().replaceAll(" ", "_");
}

export function validateKiwifyToken(payload: unknown, expectedToken: string, headerToken?: string | null) {
  if (!expectedToken) return true;
  const payloadToken = firstString(payload, ["token", "webhook_token", "webhook.token"]);
  return Boolean(
    (headerToken && safeCompare(headerToken, expectedToken)) ||
      (payloadToken && safeCompare(payloadToken, expectedToken))
  );
}

export function parseKiwifyPayload(payload: unknown, rawBody: string): ParsedKiwifyEvent {
  const eventType = normalizeEvent(
    firstString(payload, [
      "webhook_event_type",
      "event_type",
      "event",
      "trigger",
      "type",
      "status",
      "order_status",
      "data.event",
      "data.status",
      "sale.status",
      "order.status"
    ])
  );

  const orderId = firstString(payload, [
    "order_id",
    "order.id",
    "sale.id",
    "sale.order_id",
    "data.order_id",
    "data.id",
    "id"
  ]);

  const email =
    firstString(payload, [
      "customer.email",
      "Customer.email",
      "buyer.email",
      "client.email",
      "data.customer.email",
      "data.buyer.email",
      "email"
    ]) || deepFind(payload, ["email", "customer_email", "buyer_email"]);

  const name =
    firstString(payload, [
      "customer.name",
      "Customer.name",
      "buyer.name",
      "client.name",
      "data.customer.name",
      "data.buyer.name",
      "name"
    ]) || deepFind(payload, ["name", "customer_name", "buyer_name"]);

  const document =
    firstString(payload, [
      "customer.cpf",
      "customer.document",
      "Customer.cpf",
      "buyer.cpf",
      "client.cpf",
      "data.customer.cpf"
    ]) || deepFind(payload, ["cpf", "document", "customer_document"]);

  const phone =
    firstString(payload, [
      "customer.phone",
      "Customer.phone",
      "buyer.phone",
      "client.phone",
      "data.customer.phone"
    ]) || deepFind(payload, ["phone", "telefone", "cellphone"]);

  const accessEndsAt = firstDate(payload, [
    "access_until",
    "access_ends_at",
    "subscription.current_period_end",
    "subscription.next_charge_at",
    "subscription.end_date",
    "data.subscription.current_period_end",
    "data.subscription.next_charge_at"
  ]);

  const customerId = firstString(payload, [
    "customer.id",
    "Customer.id",
    "buyer.id",
    "data.customer.id",
    "customer_id"
  ]);

  const subscriptionId = firstString(payload, [
    "subscription.id",
    "subscription_id",
    "data.subscription.id",
    "data.subscription_id"
  ]);

  const productId = firstString(payload, ["product.id", "product_id", "data.product.id", "data.product_id"]);
  const productName = firstString(payload, ["product.name", "product_name", "data.product.name"]);

  const eventId =
    firstString(payload, ["event_id", "webhook_id", "request_id"]) ||
    stableHash(`${eventType}:${orderId || ""}:${email || ""}:${rawBody}`);

  const action = activationEvents.has(eventType)
    ? "activate"
    : blockingEvents.has(eventType)
      ? "block"
      : "ignore";

  return {
    eventId,
    eventType,
    orderId,
    customerId,
    subscriptionId,
    productId,
    productName,
    email,
    name,
    document,
    phone,
    accessEndsAt,
    action
  };
}

export function resolveAccessEnd(parsed: ParsedKiwifyEvent, currentAccessEndsAt?: Date | null) {
  if (parsed.accessEndsAt && parsed.accessEndsAt > new Date()) return parsed.accessEndsAt;
  const base = parsed.eventType === "subscription_renewed" && currentAccessEndsAt && currentAccessEndsAt > new Date()
    ? currentAccessEndsAt
    : new Date();
  return addYears(base, 1);
}
