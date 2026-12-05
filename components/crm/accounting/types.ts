// components/crm/accounting/types.ts
import type { Currency, Program } from "@prisma/client";

export interface AccountingEntryRow {
  id: string;
  type: string;
  category: string;
  studentId: string | null;
  studentName: string | null;
  installmentId: string | null;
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
  studentPaidCount: number;
  studentTotalCount: number;
  sequence: number;
  amount: number;
  paidAmount: number;
  remainingAmount: number;
  currency: Currency;
  dueDate: string;
  isPaid: boolean;
  isOverdue: boolean;
  daysDelta: number;
  paidAt: string | null;
  paidCurrency: Currency | null;
  paidOriginalAmt: number | null;
  exchangeRate: number | null;
  paymentMethod: string | null;
  notes: string | null;
}
