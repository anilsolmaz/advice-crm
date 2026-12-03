// lib/utils/text.ts

const TURKISH_CHAR_MAP: Record<string, string> = {
  ç: "c",
  Ç: "C",
  ğ: "g",
  Ğ: "G",
  ı: "I",
  I: "I",
  i: "i",
  İ: "I",
  ö: "o",
  Ö: "O",
  ş: "s",
  Ş: "S",
  ü: "u",
  Ü: "U",
};

/**
 * Converts Turkish characters to English ASCII equivalents and strips combining
 * diacritics and non-ASCII characters without forcing uppercase.
 */
export function toEnglishAscii(input: string): string {
  if (!input) return "";
  let out = "";
  for (let idx = 0; idx < input.length; idx++) {
    const ch = input[idx];
    out += TURKISH_CHAR_MAP[ch] ?? ch;
  }
  return out
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E\n\r\t]/g, "");
}

/**
 * Converts Turkish characters to English ASCII equivalents, strips non-ASCII
 * characters, and transforms the result to English uppercase (`i` -> `I`).
 */
export function toEnglishUpper(input: string): string {
  if (!input) return "";
  return toEnglishAscii(input)
    .replace(/i/g, "I")
    .toUpperCase();
}

export function formatYearOfStudy(raw?: string | null): string {
  const s = toEnglishUpper((raw || "").trim());
  if (!s) return "";
  if (s === "1") return "1ST YEAR";
  if (s === "2") return "2ND YEAR";
  if (s === "3") return "3RD YEAR";
  if (s === "4") return "4TH YEAR";
  if (s === "5") return "5TH YEAR";
  if (s === "6") return "6TH YEAR";
  if (s === "HAZIRLIK" || s === "PREP") return "PREP CLASS";
  return s;
}
