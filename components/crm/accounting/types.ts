// components/crm/accounting/types.ts
import type { Currency, Program } from "@prisma/client";

export interface AccountingEntryRow {
  id: string;
  type: string;
  category: string;
  studentId: string | null;
  studentName: string | null;
  installmentId: string | null;
  accountId: string | null;
  partnerSchoolId: string | null;
  partnerSchoolName: string | null;
  partnerSchoolCountry: string | null;
  advisorId: string | null;
  advisorName: string | null;
  description: string;
  amount: number;
  currency: Currency;
  paymentMethod: string | null;
  originalCurrency?: string | null;
  originalAmount?: number | null;
  exchangeRate?: number | null;
  weeksSold: number | null;
  grossAmount: number | null;
  netAmount: number | null;
  transactionDate: string;
  isPaid: boolean;
  notes: string | null;
}

export interface AccountingInstallmentRow {
  id: string;
  paymentId: string;
  paymentDescription: string;
  studentId: string;
  studentName: string;
  program: Program;
  advisorId: string | null;
  advisorName: string | null;
  sequence: number;
  amount: number;
  paidAmount: number;
  remainingAmount: number;
  currency: Currency;
  dueDate: string;
  isPaid: boolean;
  isOverdue: boolean;
  daysDelta: number; // positive = days overdue, negative/zero = days remaining
  paidAt: string | null;
  paidCurrency: Currency | null;
  paidOriginalAmt: number | null;
  exchangeRate: number | null;
  paymentMethod: string | null;
  notes: string | null;
}

export type StudentCariStatus = "COMPLETED" | "OVERDUE" | "DEBTOR" | "NO_PLAN";

export interface StudentCariCurrencyStat {
  currency: Currency;
  contracted: number;
  paid: number;
  remaining: number;
}

export interface StudentCariRow {
  studentId: string;
  studentName: string;
  program: Program;
  advisorId: string | null;
  advisorName: string | null;
  currencyStats: StudentCariCurrencyStat[];
  paidInstallments: number;
  totalInstallments: number;
  overdueCount: number;
  nextDueDate: string | null;
  status: StudentCariStatus;
}

export interface FinancialAccountRow {
  id: string;
  name: string;
  type: string;
  bankName: string | null;
  iban: string | null;
  currency: Currency;
  isActive: boolean;
  ledgerBalance: number;
  entryNet: number;
  entryCount: number;
}
