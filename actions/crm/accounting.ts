// actions/crm/accounting.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { acquireTxLock } from "@/lib/prisma/advisoryLock";
import { requireAccounting, hasAccountingAccess } from "@/lib/auth/session";
import {
  syncCommissionToLedger,
  syncManualEntryToLedger,
  voidManualEntryInLedger,
} from "@/lib/accounting/ledgerSync";
import type { Currency, Program } from "@prisma/client";

export type AccountingActionResult =
  | { success: true; id?: string }
  | { success: false; error: string };

// ── 1. Create Accounting Entry (Income / Expense / Commission - Section 8) ───

export interface AccountingEntryInput {
  type: "INCOME" | "EXPENSE" | "COMMISSION";
  category: string;
  studentId?: string | null;
  partnerSchoolId?: string | null;
  advisorId?: string | null;
  description: string;
  amount: number | string;
  currency?: Currency;
  paymentMethod?: string;
  originalCurrency?: Currency | null;
  originalAmount?: number | string | null;
  exchangeRate?: number | string | null;
  accountId?: string | null;
  weeksSold?: number | string | null;
  grossAmount?: number | string | null;
  netAmount?: number | string | null;
  transactionDate?: string;
  dueDate?: string | null;
  isPaid?: boolean;
  notes?: string | null;
}

export async function createAccountingEntry(
  input: AccountingEntryInput,
): Promise<AccountingActionResult> {
  const user = await requireAccounting();

  if (!input.description || !input.amount) {
    return { success: false, error: "Açıklama ve tutar zorunludur." };
  }

  const amountNum = Number(input.amount);
  if (!Number.isFinite(amountNum) || amountNum <= 0) {
    return { success: false, error: "Geçerli ve pozitif bir tutar giriniz." };
  }

  const entryType = input.type || "INCOME";
  const category = input.category || "TUITION";
  const currency = input.currency || "USD";
  const paymentMethod = input.paymentMethod || "BANK_TRANSFER";
  const descTrimmed = input.description.trim();
  const txDate = input.transactionDate
    ? new Date(
        input.transactionDate.length === 10
          ? `${input.transactionDate}T12:00:00.000Z`
          : input.transactionDate,
      )
    : new Date();

  const result = await prisma.$transaction(async (tx) => {
    await acquireTxLock(
      tx,
      `acct_create:${user.id}:${input.studentId || "none"}:${currency}:${amountNum}`,
    );

    const thirtySecondsAgo = new Date(Date.now() - 30_000);
    const duplicate = await tx.accountingEntry.findFirst({
      where: {
        type: entryType,
        category,
        studentId: input.studentId || null,
        amount: amountNum,
        currency,
        paymentMethod,
        description: descTrimmed,
        createdAt: { gte: thirtySecondsAgo },
      },
      select: { id: true },
    });

    if (duplicate) {
      return {
        success: false as const,
        error: "Aynı muhasebe kaydı az önce zaten oluşturuldu (mükerrer kayıt engellendi).",
      };
    }

    let studentProgram: Program | null = null;
    if (input.studentId) {
      const stu = await tx.student.findUnique({
        where: { id: input.studentId },
        select: { program: true },
      });
      studentProgram = stu?.program ?? null;
    }

    const isPaid = input.isPaid ?? true;

    const entry = await tx.accountingEntry.create({
      data: {
        type: entryType,
        category,
        studentId: input.studentId || null,
        partnerSchoolId: input.partnerSchoolId || null,
        advisorId: input.advisorId || user.id,
        description: descTrimmed,
        amount: amountNum,
        currency,
        paymentMethod,
        originalCurrency: input.originalCurrency || null,
        originalAmount: input.originalAmount ? Number(input.originalAmount) : null,
        exchangeRate: input.exchangeRate ? Number(input.exchangeRate) : null,
        accountId: input.accountId || null,
        weeksSold: input.weeksSold ? Number(input.weeksSold) : null,
        grossAmount: input.grossAmount ? Number(input.grossAmount) : null,
        netAmount: input.netAmount ? Number(input.netAmount) : null,
        transactionDate: txDate,
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        isPaid,
        notes: input.notes || null,
      },
    });

    if (isPaid) {
      await syncManualEntryToLedger(tx, {
        entryId: entry.id,
        type: entryType,
        studentId: input.studentId || null,
        program: studentProgram,
        amount: amountNum,
        currency,
        exchangeRate: input.exchangeRate ? Number(input.exchangeRate) : 1,
        accountId: input.accountId || null,
        paymentMethod,
        description: descTrimmed,
        transactionDate: txDate,
        actorId: user.id,
      });
    }

    const typeLabel =
      entryType === "INCOME"
        ? "Gelir"
        : entryType === "EXPENSE"
        ? "Gider"
        : "Komisyon";

    await tx.activityLog.create({
      data: {
        studentId: input.studentId || null,
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        actionType: "ACCOUNTING_ENTRY_CREATED",
        title: `Muhasebe ${typeLabel} Kaydı: ${amountNum.toLocaleString("tr-TR")} ${currency}`,
        description: descTrimmed,
        metadata: {
          entryId: entry.id,
          entryType,
          category,
          amount: amountNum,
          currency,
          paymentMethod,
          originalAmount: input.originalAmount ? Number(input.originalAmount) : null,
          originalCurrency: input.originalCurrency || null,
          exchangeRate: input.exchangeRate ? Number(input.exchangeRate) : null,
          accountId: input.accountId || null,
          isPaid,
          notes: input.notes || null,
        },
      },
    });

    return { success: true as const, id: entry.id };
  });

  if (!result.success) {
    return result;
  }

  revalidatePath("/accounting");
  revalidatePath("/accounting/ledger");
  revalidatePath("/accounting/denetim");
  if (input.studentId) revalidatePath(`/students/${input.studentId}`);
  return { success: true, id: result.id };
}

export async function deleteAccountingEntry(
  entryId: string,
): Promise<AccountingActionResult> {
  const user = await requireAccounting();

  await prisma.$transaction(async (tx) => {
    await acquireTxLock(tx, `acct_del:${entryId}`);
    const existing = await tx.accountingEntry.findUnique({
      where: { id: entryId },
    });
    await tx.accountingEntry.deleteMany({ where: { id: entryId } });
    await voidManualEntryInLedger(tx, entryId, "Muhasebe hareketi silindi");

    if (existing) {
      await tx.activityLog.create({
        data: {
          studentId: existing.studentId,
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          actionType: "ACCOUNTING_ENTRY_DELETED",
          title: `Muhasebe Kaydı Silindi: ${Number(existing.amount).toLocaleString("tr-TR")} ${existing.currency}`,
          description: existing.description,
          metadata: {
            entryId: existing.id,
            entryType: existing.type,
            category: existing.category,
            amount: Number(existing.amount),
            currency: existing.currency,
            paymentMethod: existing.paymentMethod,
            notes: existing.notes,
          },
        },
      });
    }
  });

  revalidatePath("/accounting");
  revalidatePath("/accounting/ledger");
  revalidatePath("/accounting/denetim");
  return { success: true };
}

const DEFAULT_FINANCIAL_ACCOUNTS: Array<{
  name: string;
  type: "BANK" | "CASH";
  currency: Currency;
}> = [
  { name: "TL Banka Hesabı (Havale / EFT)", type: "BANK", currency: "TRY" },
  { name: "USD Döviz Banka Hesabı", type: "BANK", currency: "USD" },
  { name: "EUR Döviz Banka Hesabı", type: "BANK", currency: "EUR" },
  { name: "TL Nakit Kasa (Ofis)", type: "CASH", currency: "TRY" },
  { name: "USD Nakit Kasa (Ofis)", type: "CASH", currency: "USD" },
];

export async function bootstrapDefaultFinancialAccounts(): Promise<
  AccountingActionResult & { createdCount?: number }
> {
  await requireAccounting();

  const createdCount = await prisma.$transaction(async (tx) => {
    await acquireTxLock(tx, "bootstrap_default_financial_accounts");
    const existing = await tx.financialAccount.findMany({
      select: { name: true },
    });
    const existingNames = new Set(existing.map((a) => a.name.trim().toLowerCase()));

    let added = 0;
    for (const def of DEFAULT_FINANCIAL_ACCOUNTS) {
      if (!existingNames.has(def.name.toLowerCase())) {
        await tx.financialAccount.create({
          data: {
            name: def.name,
            type: def.type,
            currency: def.currency,
            isActive: true,
          },
        });
        added++;
      }
    }
    return added;
  });

  revalidatePath("/accounting");
  revalidatePath("/accounting/ledger");
  revalidatePath("/students");
  return { success: true, createdCount };
}

export async function toggleFinancialAccountActive(
  accountId: string,
  isActive: boolean,
): Promise<AccountingActionResult> {
  await requireAccounting();
  await prisma.financialAccount.update({
    where: { id: accountId },
    data: { isActive },
  });
  revalidatePath("/accounting");
  revalidatePath("/accounting/ledger");
  return { success: true };
}

// ── 2. WAT Accommodation Sold → Auto-Reflect Commission to Accounting (§4 & §8)

export async function recordWatAccommodationSale(
  studentId: string,
  accommodationSold: boolean,
  commissionAmount: number | string,
  notes?: string,
): Promise<AccountingActionResult> {
  const user = await requireAccounting();
  if (!hasAccountingAccess(user)) {
    return { success: false, error: "Konaklama komisyonu muhasebe kaydı için muhasebe yetkisi gereklidir." };
  }

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { user: true },
  });
  if (!student) return { success: false, error: "Öğrenci bulunamadı." };

  const commValue = Number(commissionAmount) || 0;

  await prisma.$transaction(async (tx) => {
    await tx.watDetail.upsert({
      where: { studentId },
      create: {
        studentId,
        accommodationSold,
        accommodationCommission: commValue,
      },
      update: {
        accommodationSold,
        accommodationCommission: commValue,
      },
    });

    const existingComm = await tx.accountingEntry.findFirst({
      where: {
        studentId,
        category: "ACCOMMODATION_COMMISSION",
      },
      orderBy: { createdAt: "desc" },
    });

    if (accommodationSold && commValue > 0) {
      if (existingComm) {
        await tx.accountingEntry.update({
          where: { id: existingComm.id },
          data: {
            amount: commValue,
            notes: notes || existingComm.notes,
          },
        });
      } else {
        await tx.accountingEntry.create({
          data: {
            type: "COMMISSION",
            category: "ACCOMMODATION_COMMISSION",
            studentId,
            advisorId: student.advisorId || user.id,
            description: `WAT Konaklama Satış Komisyonu — ${student.user.fullName}`,
            amount: commValue,
            currency: "USD",
            paymentMethod: "BANK_TRANSFER",
            isPaid: true,
            notes: notes || "Öğrenci konaklama satışından otomatik yansıtıldı.",
          },
        });
      }
    } else if (existingComm) {
      await tx.accountingEntry.delete({ where: { id: existingComm.id } });
    }

    await syncCommissionToLedger(tx, {
      referenceId: `WAT_ACC_${studentId}`,
      studentId,
      program: student.program,
      description: `WAT Konaklama Satış Komisyonu — ${student.user.fullName}`,
      amount: commValue,
      currency: "USD",
      active: accommodationSold && commValue > 0,
      actorId: user.id,
    });

    await tx.activityLog.create({
      data: {
        studentId,
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        actionType: "ACCOMMODATION_COMMISSION_UPDATED",
        title:
          accommodationSold && commValue > 0
            ? `WAT Konaklama Komisyonu Kaydedildi: ${commValue} USD`
            : "WAT Konaklama Komisyonu Kaldırıldı",
        description: notes || student.user.fullName,
        metadata: {
          amount: commValue,
          currency: "USD",
          accommodationSold,
          notes: notes || null,
        },
      },
    });
  });

  revalidatePath(`/students/${studentId}`);
  revalidatePath("/accounting");
  revalidatePath("/accounting/ledger");
  revalidatePath("/accounting/denetim");
  return { success: true };
}
