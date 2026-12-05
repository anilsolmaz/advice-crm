// lib/accounting/currencySummary.ts
import type { Currency, Program } from "@prisma/client";
import { CURRENCY_SYMBOLS, PROGRAM_LABELS as CRM_PROGRAM_LABELS } from "@/types/crm";

export const CURRENCY_ORDER: Currency[] = ["USD", "EUR", "GBP", "TRY"];

export const PROGRAM_LABELS: Record<Program, string> = {
  ...CRM_PROGRAM_LABELS,
  WORK_AND_TRAVEL: "Work & Travel",
  ACADEMY: "Akademi",
  LANGUAGE_SCHOOL: "Dil Okulları",
  SUMMER_CAMP: "Yaz Okulları",
  VISA_CONSULTING: "Vize Danışmanlık",
};

export const CATEGORY_LABELS: Record<string, string> = {
  TUITION: "Program / Eğitim Ücreti",
  SCHOOL_COMMISSION: "Partner Okul Komisyonu",
  ACCOMMODATION_COMMISSION: "WAT Konaklama Komisyonu",
  VISA_FEE: "Vize / SEVIS / Harç",
  SPONSOR_PAYMENT: "Sponsor Ödemesi",
  OFFICE_EXPENSE: "Ofis / Genel Gider",
  STAFF_EXPENSE: "Personel / Prim Gideri",
  MARKETING: "Pazarlama / Reklam",
  REFUND: "İade (Refund)",
  OTHER: "Diğer",
};

export function sumByCurrency<T>(
  rows: T[],
  getCurrency: (row: T) => Currency,
  getAmount: (row: T) => number,
): Partial<Record<Currency, number>> {
  const map: Partial<Record<Currency, number>> = {};
  for (const row of rows) {
    const val = Number(getAmount(row)) || 0;
    if (!Number.isFinite(val) || Math.abs(val) < 0.0001) continue;
    const cur = getCurrency(row);
    map[cur] = Math.round(((map[cur] ?? 0) + val) * 100) / 100;
  }
  return map;
}

export function formatMoney(amount: number, currency: Currency): string {
  const val = Number(amount) || 0;
  const sign = val < 0 ? "-" : "";
  const abs = Math.abs(val);
  const absStr = abs.toLocaleString("tr-TR", {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${CURRENCY_SYMBOLS[currency]}${absStr}`;
}

export function formatCurrencyBreakdown(
  map: Partial<Record<Currency, number>>,
  emptyLabel = "$0",
): { currency: Currency; formatted: string; raw: number }[] {
  const list = CURRENCY_ORDER.filter(
    (c) => Math.abs(map[c] ?? 0) > 0.001,
  ).map((c) => {
    const val = map[c] ?? 0;
    return {
      currency: c,
      formatted: formatMoney(val, c),
      raw: val,
    };
  });

  if (list.length === 0) {
    return [{ currency: "USD", formatted: emptyLabel, raw: 0 }];
  }
  return list;
}
