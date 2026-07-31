import "server-only";

import { db } from "@/lib/db";
import { decryptSecretValue, encryptSecretValue } from "@/lib/security";

export const DEFAULT_SETTINGS = {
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
  "smtp.pass": process.env.SMTP_PASS || "",
  "smtp.fromName": process.env.SMTP_FROM_NAME || "Calculadora de Precificação de Serviços",
  "smtp.fromEmail": process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || ""
} as const;

export type SettingKey = keyof typeof DEFAULT_SETTINGS;
export type SettingsMap = Record<SettingKey, string | number | boolean>;

const SECRET_SETTING_KEYS = new Set<SettingKey>(["smtp.pass"]);

function serializeSetting(key: SettingKey, value: SettingsMap[SettingKey]) {
  if (SECRET_SETTING_KEYS.has(key) && typeof value === "string") {
    return JSON.stringify(encryptSecretValue(value));
  }
  return JSON.stringify(value);
}

function parseSetting(key: SettingKey, value: string): SettingsMap[SettingKey] {
  let parsed: unknown;

  try {
    parsed = JSON.parse(value);
  } catch {
    parsed = value;
  }

  if (SECRET_SETTING_KEYS.has(key) && typeof parsed === "string") {
    return decryptSecretValue(parsed) as SettingsMap[SettingKey];
  }

  return parsed as SettingsMap[SettingKey];
}

export async function getSettings(): Promise<SettingsMap> {
  const rows = await db.appSetting.findMany();
  const settings = { ...DEFAULT_SETTINGS } as SettingsMap;

  for (const row of rows) {
    if (row.key in settings) {
      settings[row.key as SettingKey] = parseSetting(row.key as SettingKey, row.value);
    }
  }

  return settings;
}

export async function getSetting<T extends SettingsMap[SettingKey]>(
  key: SettingKey,
  fallback = DEFAULT_SETTINGS[key] as T
): Promise<T> {
  const row = await db.appSetting.findUnique({ where: { key } });
  if (!row) return fallback;
  return parseSetting(key, row.value) as T;
}

export async function updateSettings(input: Partial<SettingsMap>) {
  const entries = Object.entries(input).filter(([key]) => key in DEFAULT_SETTINGS) as [
    SettingKey,
    SettingsMap[SettingKey]
  ][];

  await db.$transaction(
    entries.map(([key, value]) =>
      db.appSetting.upsert({
        where: { key },
        create: { key, value: serializeSetting(key, value) },
        update: { value: serializeSetting(key, value) }
      })
    )
  );
}

export function publicSettings(settings: SettingsMap) {
  return {
    appName: String(settings["app.name"]),
    appDomain: String(settings["app.domain"]),
    supportWhatsapp: String(settings["support.whatsapp"]),
    tutorialUrl: String(settings["tutorial.youtubeUrl"])
  };
}
