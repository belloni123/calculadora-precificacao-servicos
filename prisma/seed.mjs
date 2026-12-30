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

async function createAdminIfMissing(email, password, name) {
  const existing = await prisma.user.findUnique({ where: { email }, select: { role: true } });
  if (existing) {
    if (existing.role !== "ADMIN") {
      throw new Error("O e-mail administrativo já pertence a um usuário sem esse perfil.");
    }
    return;
  }
  if (!password || password.trim().length < 14 || Buffer.byteLength(password) > 72) {
    throw new Error("Configure uma senha administrativa com pelo menos 14 caracteres e até 72 bytes.");
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.upsert({
      where: { email },
      create: { name, email, status: "ACTIVE", accessStartsAt: new Date(), accessEndsAt: null },
      update: {}
    });
    await tx.user.create({
      data: { tenantId: tenant.id, email, name, passwordHash, role: "ADMIN", status: "ACTIVE" }
    });
  });
}

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail) throw new Error("Configure ADMIN_EMAIL para inicializar a calculadora.");
  await createAdminIfMissing(adminEmail, process.env.ADMIN_PASSWORD, "Felipe Belloni");

  const additionalEmail = process.env.ADDITIONAL_ADMIN_EMAIL?.trim().toLowerCase();
  if (additionalEmail && process.env.ADDITIONAL_ADMIN_PASSWORD) {
    await createAdminIfMissing(
      additionalEmail,
      process.env.ADDITIONAL_ADMIN_PASSWORD,
      process.env.ADDITIONAL_ADMIN_NAME?.trim() || "Administrador"
    );
  }

  await Promise.all(Object.entries(defaults).map(([key, value]) => upsertSetting(key, value)));

  if (process.env.CREATE_DEMO_USER === "true" && process.env.NODE_ENV !== "production") {
    const demoPassword = process.env.DEMO_PASSWORD;
    if (!demoPassword || demoPassword.trim().length < 14 || Buffer.byteLength(demoPassword) > 72) {
      throw new Error("Configure DEMO_PASSWORD com pelo menos 14 caracteres e até 72 bytes.");
    }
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

    const demoHash = await bcrypt.hash(demoPassword, 12);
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
