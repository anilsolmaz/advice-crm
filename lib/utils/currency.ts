// lib/utils/currency.ts
// ─────────────────────────────────────────────────────────────────────────────
// Currency formatting for the CRM and portal UIs.
// Default locale is tr-TR (Turkish number formatting).
// Decimal values from Prisma arrive as strings — parse before formatting.
// ─────────────────────────────────────────────────────────────────────────────
import type { Currency } from "@prisma/client";

const CURRENCY_LOCALE_MAP: Record<Currency, string> = {
  TRY: "tr-TR",
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
};

/**
 * Formats a monetary amount with the correct locale and currency symbol.
 *
 * @param amount    Number or string (Prisma Decimal) to format.
 * @param currency  One of: TRY | USD | EUR | GBP
 * @returns         e.g. "1.500,00 ₺" | "$2,500.00" | "1.200,00 €"
 */
export function formatCurrency(
  amount: number | string,
  currency: Currency,
): string {
  const value = typeof amount === "string" ? parseFloat(amount) : amount;

  if (isNaN(value)) return "—";

  return new Intl.NumberFormat(CURRENCY_LOCALE_MAP[currency], {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Returns whether an installment due date has passed and the installment
 * is not yet paid — used for OVERDUE badge logic.
 */
export function isOverdue(dueDate: Date, isPaid: boolean): boolean {
  if (isPaid) return false;
  return dueDate < new Date();
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: "Banka (Havale/EFT)",
  CASH: "Nakit (Kasa)",
  CASH_ELDEN: "Nakit (Elden)",
  CREDIT_CARD: "Kredi Kartı / POS",
  OTHER: "Diğer",
};

export function getInstallmentPaidAmount(inst: {
  isPaid: boolean;
  amount: unknown;
  paidAmount?: unknown;
}): number {
  if (inst.paidAmount !== null && inst.paidAmount !== undefined && inst.paidAmount !== "") {
    const parsed = Number(inst.paidAmount);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Number(parsed.toFixed(2));
    }
  }
  if (inst.isPaid) {
    return Number(Number(inst.amount || 0).toFixed(2));
  }
  return 0;
}

export function getInstallmentRemainingAmount(inst: {
  isPaid: boolean;
  amount: unknown;
  paidAmount?: unknown;
}): number {
  const total = Number(inst.amount || 0);
  const paid = getInstallmentPaidAmount(inst);
  return Math.max(0, Number((total - paid).toFixed(2)));
}
