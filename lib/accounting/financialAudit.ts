// lib/accounting/financialAudit.ts
// Client- and server-safe metadata & types for the Admin-only Financial Audit view.
// Keep free of Prisma imports so client components can safely import these constants.

export const FINANCIAL_AUDIT_ACTION_TYPES = [
  "PAYMENT_PLAN_CREATED",
  "PAYMENT_PLAN_UPDATED",
  "PAYMENT_PLAN_DELETED",
  "INSTALLMENT_PAID",
  "INSTALLMENT_REVERTED",
  "PAYMENT_RECORDED",
  "PAYMENT_PROOF_UPLOADED",
  "ACCOUNTING_ENTRY_CREATED",
  "ACCOUNTING_ENTRY_DELETED",
  "ACCOMMODATION_COMMISSION_UPDATED",
  "LEDGER_ENTRY_CREATED",
  "LEDGER_ENTRY_VOIDED",
  "REVENUE_RECOGNIZED",
  "ACCOUNTING_PERIOD_LOCKED",
] as const;

export type FinancialAuditActionType =
  (typeof FINANCIAL_AUDIT_ACTION_TYPES)[number];

export type FinancialAuditCategory =
  | "PLAN"
  | "COLLECTION"
  | "REVERSAL"
  | "ACCOUNTING";

export type FinancialAuditTone =
  | "emerald"
  | "brand"
  | "amber"
  | "rose"
  | "slate";

export interface FinancialAuditActionMeta {
  label: string;
  category: FinancialAuditCategory;
  tone: FinancialAuditTone;
}

export const FINANCIAL_ACTION_META: Record<string, FinancialAuditActionMeta> = {
  PAYMENT_PLAN_CREATED: {
    label: "Ödeme Planı Oluşturuldu",
    category: "PLAN",
    tone: "brand",
  },
  PAYMENT_PLAN_UPDATED: {
    label: "Ödeme Planı Güncellendi",
    category: "PLAN",
    tone: "brand",
  },
  PAYMENT_PLAN_DELETED: {
    label: "Ödeme Planı Silindi",
    category: "REVERSAL",
    tone: "rose",
  },
  INSTALLMENT_PAID: {
    label: "Taksit Tahsilatı",
    category: "COLLECTION",
    tone: "emerald",
  },
  INSTALLMENT_REVERTED: {
    label: "Tahsilat Geri Alındı",
    category: "REVERSAL",
    tone: "rose",
  },
  PAYMENT_RECORDED: {
    label: "Doğrudan Tahsilat",
    category: "COLLECTION",
    tone: "emerald",
  },
  PAYMENT_PROOF_UPLOADED: {
    label: "Ödeme / Dekont Bildirimi",
    category: "COLLECTION",
    tone: "amber",
  },
  ACCOUNTING_ENTRY_CREATED: {
    label: "Kasa / Muhasebe Kaydı",
    category: "ACCOUNTING",
    tone: "emerald",
  },
  ACCOUNTING_ENTRY_DELETED: {
    label: "Muhasebe Kaydı Silindi",
    category: "REVERSAL",
    tone: "rose",
  },
  ACCOMMODATION_COMMISSION_UPDATED: {
    label: "Konaklama Komisyonu",
    category: "ACCOUNTING",
    tone: "brand",
  },
  LEDGER_ENTRY_CREATED: {
    label: "Defter Hareketi",
    category: "ACCOUNTING",
    tone: "slate",
  },
  LEDGER_ENTRY_VOIDED: {
    label: "Defter Kaydı İptali",
    category: "REVERSAL",
    tone: "rose",
  },
  REVENUE_RECOGNIZED: {
    label: "Gelir Tahakkuku",
    category: "ACCOUNTING",
    tone: "brand",
  },
  ACCOUNTING_PERIOD_LOCKED: {
    label: "Dönem Kilidi Değişikliği",
    category: "ACCOUNTING",
    tone: "amber",
  },
};

export interface FinancialAuditMetadata {
  paymentId?: string;
  installmentId?: string;
  entryId?: string;
  transactionId?: string;
  originalTransactionId?: string;
  sequence?: number;
  amount?: number;
  currency?: string;
  collectedAmount?: number;
  collectedCurrency?: string;
  exchangeRate?: number;
  paymentMethod?: string;
  accountId?: string | null;
  accountName?: string | null;
  newPaidTotal?: number;
  targetTotal?: number;
  previousTotal?: number;
  previousCurrency?: string;
  newTotal?: number;
  installmentCount?: number;
  removedCount?: number;
  preRegistrationFee?: number;
  preRegistrationPaid?: boolean;
  revertedEntryCount?: number;
  entryType?: string;
  category?: string;
  originalAmount?: number | null;
  originalCurrency?: string | null;
  isPaid?: boolean;
  accommodationSold?: boolean;
  kind?: string;
  reason?: string | null;
  year?: number;
  month?: number;
  isLocked?: boolean;
  itemCategory?: string;
  partnerSchoolId?: string | null;
  weeksSold?: number | null;
  guardianName?: string | null;
  receiptUrl?: string | null;
  notes?: string | null;
  [key: string]: unknown;
}

export interface FinancialAuditRow {
  id: string;
  actionType: string;
  title: string;
  description: string | null;
  actorId: string | null;
  actorName: string;
  actorRole: string | null;
  studentId: string | null;
  studentName: string | null;
  studentProgram: string | null;
  metadata: FinancialAuditMetadata | null;
  createdAt: string;
}
