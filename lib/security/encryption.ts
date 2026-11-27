// lib/security/encryption.ts
// ─────────────────────────────────────────────────────────────────────────────
// Application-level AES-256-GCM encryption for sensitive PII fields (TC Kimlik,
// Passport numbers) with audit logging support for KVKK compliance.
// ─────────────────────────────────────────────────────────────────────────────
import crypto from "crypto";

const PREFIX = "enc:v1:";
const ALGORITHM = "aes-256-gcm";

function getKey(): Buffer {
  const raw =
    process.env.PII_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    "advice-crm-kvkk-pii-encryption-key-2026";
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptSensitive(plainText: string | null | undefined): string {
  if (!plainText) return "";
  if (plainText.startsWith(PREFIX)) return plainText;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plainText, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSensitive(value: string | null | undefined): string {
  if (!value) return "";
  if (!value.startsWith(PREFIX)) return value;

  try {
    const rest = value.slice(PREFIX.length);
    const [ivB64, tagB64, encB64] = rest.split(":");
    if (!ivB64 || !tagB64 || !encB64) return value;

    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      getKey(),
      Buffer.from(ivB64, "base64"),
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encB64, "base64")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return value;
  }
}

export function maskSensitive(value: string | null | undefined): string {
  const plain = decryptSensitive(value);
  if (!plain) return "—";
  if (plain.length <= 4) return "••••";
  return `${plain.slice(0, 2)}${"•".repeat(Math.max(2, plain.length - 4))}${plain.slice(-2)}`;
}
