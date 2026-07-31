import crypto from "node:crypto";
import bcrypt from "bcryptjs";

const PASSWORD_UPPERCASE = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const PASSWORD_LOWERCASE = "abcdefghijkmnopqrstuvwxyz";
const PASSWORD_DIGITS = "23456789";
const PASSWORD_SYMBOLS = "@$%*!#?";
const PASSWORD_CHARS = `${PASSWORD_UPPERCASE}${PASSWORD_LOWERCASE}${PASSWORD_DIGITS}${PASSWORD_SYMBOLS}`;
const ENCRYPTED_PREFIX = "enc:v1:";

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function makeTemporaryPassword(length = 18) {
  const safeLength = Math.max(length, 12);
  const password = [
    PASSWORD_UPPERCASE[crypto.randomInt(PASSWORD_UPPERCASE.length)],
    PASSWORD_LOWERCASE[crypto.randomInt(PASSWORD_LOWERCASE.length)],
    PASSWORD_DIGITS[crypto.randomInt(PASSWORD_DIGITS.length)],
    PASSWORD_SYMBOLS[crypto.randomInt(PASSWORD_SYMBOLS.length)]
  ];

  while (password.length < safeLength) {
    password.push(PASSWORD_CHARS[crypto.randomInt(PASSWORD_CHARS.length)]);
  }

  for (let index = password.length - 1; index > 0; index -= 1) {
    const swapIndex = crypto.randomInt(index + 1);
    [password[index], password[swapIndex]] = [password[swapIndex], password[index]];
  }

  return password.join("");
}

export function makeToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function safeCompare(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export function isStrongPassword(password: string) {
  return (
    password.length >= 12 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /\d/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

export const PASSWORD_POLICY_MESSAGE =
  "A senha precisa ter pelo menos 12 caracteres, com letra maiúscula, minúscula, número e símbolo.";

export function stableHash(input: string) {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function encryptionKey() {
  const source = process.env.SETTINGS_ENCRYPTION_KEY || process.env.AUTH_SECRET || "";
  if (process.env.NODE_ENV === "production" && source.length < 32) {
    throw new Error("SETTINGS_ENCRYPTION_KEY ou AUTH_SECRET precisa ter pelo menos 32 caracteres em produção.");
  }
  return crypto.createHash("sha256").update(source || "local-settings-key").digest();
}

export function encryptSecretValue(value: string) {
  if (!value || value.startsWith(ENCRYPTED_PREFIX)) return value;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${ENCRYPTED_PREFIX}${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptSecretValue(value: string) {
  if (!value || !value.startsWith(ENCRYPTED_PREFIX)) return value;

  const parts = value.slice(ENCRYPTED_PREFIX.length).split(".");
  if (parts.length !== 3) return "";

  try {
    const [iv, tag, encrypted] = parts.map((part) => Buffer.from(part, "base64url"));
    const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

export function addYears(date: Date, years: number) {
  const next = new Date(date);
  next.setFullYear(next.getFullYear() + years);
  return next;
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}
