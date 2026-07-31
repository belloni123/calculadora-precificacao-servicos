import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

const prisma = new PrismaClient();
const encryptedPrefix = "enc:v1:";

function encryptionKey() {
  const source = process.env.SETTINGS_ENCRYPTION_KEY || process.env.AUTH_SECRET || "";
  if (process.env.NODE_ENV === "production" && source.length < 32) {
    throw new Error("SETTINGS_ENCRYPTION_KEY ou AUTH_SECRET precisa ter pelo menos 32 caracteres em produção.");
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
  "app.name": "Calculadora de Precificação de Serviços",
  "app.domain": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  "support.whatsapp": "",
  "tutorial.youtubeUrl": "https://www.youtube.com/watch?v=ofuPr0mkmNA",
  "kiwify.webhookToken": "",
  "smtp.host": process.env.SMTP_HOST || "smtp.gmail.com",
  "smtp.port": Number(process.env.SMTP_PORT || 465),
  "smtp.secure": String(process.env.SMTP_SECURE || "true") === "true",
  "smtp.security": process.env.SMTP_SECURITY || (String(process.env.SMTP_SECURE || "true") === "true" ? "ssl" : "tls"),
  "smtp.user": process.env.SMTP_USER || "",
  "smtp.pass": encryptSecretValue(process.env.SMTP_PASS || ""),
  "smtp.fromName": process.env.SMTP_FROM_NAME || "Calculadora de Precificação de Serviços",
  "smtp.fromEmail": process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || ""
};

async function upsertSetting(key, value) {
  await prisma.appSetting.upsert({
    where: { key },
    create: { key, value: JSON.stringify(value) },
    update: {}
  });
}

async function ensureAdminTenant(email, name) {
  return prisma.tenant.upsert({
    where: { email },
    create: {
      name,
      email,
      status: "ACTIVE",
      accessStartsAt: new Date(),
      accessEndsAt: null
    },
    update: {
      name,
      status: "ACTIVE",
      accessEndsAt: null
    }
  });
}

async function main() {
  await Promise.all(Object.entries(defaults).map(([key, value]) => upsertSetting(key, value)));

  const adminEmail = process.env.ADMIN_EMAIL || "felipe@agenciab16.com.br";
  const adminPassword = process.env.ADMIN_PASSWORD || "ChangeMe@123456789";
  const adminHash = await bcrypt.hash(adminPassword, 12);
  const adminTenant = await ensureAdminTenant(adminEmail.toLowerCase(), "Felipe Belloni");

  await prisma.user.upsert({
    where: { email: adminEmail.toLowerCase() },
    create: {
      tenantId: adminTenant.id,
      email: adminEmail.toLowerCase(),
      name: "Felipe Belloni",
      passwordHash: adminHash,
      role: "ADMIN",
      status: "ACTIVE"
    },
    update: {
      tenantId: adminTenant.id,
      role: "ADMIN",
      status: "ACTIVE"
    }
  });

  const additionalAdminEmail = process.env.ADDITIONAL_ADMIN_EMAIL?.trim().toLowerCase();
  const additionalAdminPassword = process.env.ADDITIONAL_ADMIN_PASSWORD;
  const additionalAdminName = process.env.ADDITIONAL_ADMIN_NAME?.trim() || "Administrador";

  if (additionalAdminEmail && additionalAdminPassword) {
    const additionalAdminHash = await bcrypt.hash(additionalAdminPassword, 12);
    const additionalAdminTenant = await ensureAdminTenant(additionalAdminEmail, additionalAdminName);
    await prisma.user.upsert({
      where: { email: additionalAdminEmail },
      create: {
        tenantId: additionalAdminTenant.id,
        email: additionalAdminEmail,
        name: additionalAdminName,
        passwordHash: additionalAdminHash,
        role: "ADMIN",
        status: "ACTIVE",
        mustChangePassword: false
      },
      update: {
        tenantId: additionalAdminTenant.id,
        name: additionalAdminName,
        passwordHash: additionalAdminHash,
        role: "ADMIN",
        status: "ACTIVE",
        mustChangePassword: false
      }
    });
  }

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
            name: "Tinta látex branca",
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
