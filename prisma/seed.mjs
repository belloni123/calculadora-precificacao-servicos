import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

const prisma = new PrismaClient();
const encryptedPrefix = "enc:v1:";

function encryptionKey() {
  const source = process.env.SETTINGS_ENCRYPTION_KEY || process.env.AUTH_SECRET || "";
  if (process.env.NODE_ENV === "production" && source.length < 32) {
    throw new Error("SETTINGS_ENCRYPTION_KEY ou AUTH_SECRET precisa ter pelo menos 32 caracteres em producao.");
  }
  return crypto.createHash("sha256").update(source || "local-settings-key").digest();
}

function encryptSecretValue(value) {
  if (!value || value.startsWith(encryptedPrefix)) return value;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${encryptedPrefix}${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

const defaults = {
  "app.name": "Calculadora de Precificacao de Servicos",
  "app.domain": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  "support.whatsapp": "",
  "kiwify.webhookToken": "",
  "smtp.host": process.env.SMTP_HOST || "smtp.gmail.com",
  "smtp.port": Number(process.env.SMTP_PORT || 465),
  "smtp.secure": String(process.env.SMTP_SECURE || "true") === "true",
  "smtp.security": process.env.SMTP_SECURITY || (String(process.env.SMTP_SECURE || "true") === "true" ? "ssl" : "tls"),
  "smtp.user": process.env.SMTP_USER || "",
  "smtp.pass": encryptSecretValue(process.env.SMTP_PASS || ""),
  "smtp.fromName": process.env.SMTP_FROM_NAME || "Calculadora de Precificacao de Servicos",
  "smtp.fromEmail": process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || ""
};

async function upsertSetting(key, value) {
  await prisma.appSetting.upsert({
    where: { key },
    create: { key, value: JSON.stringify(value) },
    update: {}
  });
}

async function main() {
  await Promise.all(Object.entries(defaults).map(([key, value]) => upsertSetting(key, value)));

  const adminEmail = process.env.ADMIN_EMAIL || "felipe@agenciab16.com.br";
  const adminPassword = process.env.ADMIN_PASSWORD || "ChangeMe@123456789";
  const adminHash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { email: adminEmail.toLowerCase() },
    create: {
      email: adminEmail.toLowerCase(),
      name: "Administrador B16",
      passwordHash: adminHash,
      role: "ADMIN",
      status: "ACTIVE"
    },
    update: {
      role: "ADMIN",
      status: "ACTIVE"
    }
  });

  if (process.env.CREATE_DEMO_USER === "true") {
    const demoTenant = await prisma.tenant.upsert({
      where: { email: "cliente@exemplo.com" },
      create: {
        name: "Cliente Exemplo",
        email: "cliente@exemplo.com",
        status: "ACTIVE",
        accessStartsAt: new Date(),
        accessEndsAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
      },
      update: {}
    });

    const demoHash = await bcrypt.hash("Cliente@123456", 12);
    await prisma.user.upsert({
      where: { email: "cliente@exemplo.com" },
      create: {
        tenantId: demoTenant.id,
        email: "cliente@exemplo.com",
        name: "Cliente Exemplo",
        passwordHash: demoHash,
        status: "ACTIVE"
      },
      update: {}
    });

    const count = await prisma.stockItem.count({ where: { tenantId: demoTenant.id } });
    if (!count) {
      await prisma.stockItem.createMany({
        data: [
          {
            tenantId: demoTenant.id,
            sku: "TNT-001",
            name: "Tinta latex branca",
            purchaseUnit: "L",
            packageQuantity: 1,
            packagePrice: 20
          },
          {
            tenantId: demoTenant.id,
            sku: "LIX-001",
            name: "Lixa para parede",
            purchaseUnit: "un",
            packageQuantity: 1,
            packagePrice: 3.5
          }
        ]
      });
    }
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
