// actions/crm/ledger.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { acquireTxLock } from "@/lib/prisma/advisoryLock";
import { requireAccounting } from "@/lib/auth/session";
import type { Currency } from "@prisma/client";

async function assertPeriodUnlocked(date: Date) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const lock = await prisma.accountingPeriodLock.findUnique({
    where: { year_month: { year, month } },
  });
  if (lock?.isLocked) {
    throw new Error(
      `${month.toString().padStart(2, "0")}/${year} dönemi kilitlidir. Yeni kayıt veya iptal yapılamaz.`,
    );
  }
}

export async function createFinancialAccount(input: {
  name: string;
  type: "BANK" | "CASH" | "CREDIT_CARD" | "LOAN" | "PERSONNEL_ADVANCE";
  bankName?: string;
  iban?: string;
  currency: Currency;
  creditLimit?: number | null;
  statementDay?: number | null;
  dueDay?: number | null;
}) {
  await requireAccounting();
  const trimmedName = input.name.trim();
  if (!trimmedName) return { success: false, error: "Hesap adı zorunludur." };

  const result = await prisma.$transaction(async (tx) => {
    await acquireTxLock(tx, `fin_acc:${trimmedName.toLowerCase()}`);

    const duplicate = await tx.financialAccount.findFirst({
      where: {
        isActive: true,
        name: { equals: trimmedName, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (duplicate) {
      return {
        success: false as const,
        error: `"${trimmedName}" adında aktif bir hesap zaten mevcut.`,
      };
    }

    await tx.financialAccount.create({
      data: {
        name: trimmedName,
        type: input.type,
        bankName: input.bankName?.trim() || null,
        iban: input.iban?.trim() || null,
        currency: input.currency || "TRY",
        creditLimit: input.creditLimit ? Number(input.creditLimit) : null,
        statementDay: input.statementDay ? Number(input.statementDay) : null,
        dueDay: input.dueDay ? Number(input.dueDay) : null,
      },
    });

    return { success: true as const };
  });

  if (!result.success) return result;

  revalidatePath("/accounting/ledger");
  revalidatePath("/accounting");
  return { success: true };
}

export async function createLedgerEntry(input: {
  kind: "QUICK_EXPENSE" | "DEFERRED_COLLECTION" | "EARNED_INCOME" | "PASS_THROUGH" | "COMMISSION";
  description: string;
  amount: number;
  currency: Currency;
  exchangeRate?: number;
  accountId: string;
  departmentId?: string | null;
  studentId?: string | null;
  transactionDate?: string;
  notes?: string;
}) {
  const staff = await requireAccounting();
  const amount = Number(input.amount);
  if (!input.description.trim() || !amount || amount <= 0 || !input.accountId) {
    return { success: false, error: "Açıklama, hesap ve pozitif tutar zorunludur." };
  }

  const txDate = input.transactionDate ? new Date(input.transactionDate) : new Date();
  try {
    await assertPeriodUnlocked(txDate);
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }

  const account = await prisma.financialAccount.findUnique({
    where: { id: input.accountId },
  });
  if (!account) return { success: false, error: "Hesap bulunamadı." };

  const assetCode = account.type === "CASH" ? "CASH" : "BANK";
  const isExpense = input.kind === "QUICK_EXPENSE";
  const counterCode =
    input.kind === "QUICK_EXPENSE"
      ? "EXPENSE"
      : input.kind === "DEFERRED_COLLECTION"
        ? "DEFERRED_REVENUE"
        : input.kind === "PASS_THROUGH"
          ? "PASS_THROUGH"
          : "EARNED_REVENUE";

  const referenceType =
    input.kind === "QUICK_EXPENSE"
      ? "EXPENSE"
      : input.kind === "COMMISSION"
        ? "COMMISSION_INVOICE"
        : "INSTALLMENT";

  const result = await prisma.$transaction(async (tx) => {
    await acquireTxLock(tx, `ledger:${staff.id}:${input.accountId}:${amount}`);
    const thirtySecondsAgo = new Date(Date.now() - 30_000);
    const duplicate = await tx.ledgerTransaction.findFirst({
      where: {
        createdById: staff.id,
        description: input.description.trim(),
        currency: input.currency || account.currency,
        studentId: input.studentId || null,
        createdAt: { gte: thirtySecondsAgo },
        lines: {
          some: { amount },
        },
      },
      select: { id: true },
    });
    if (duplicate) {
      return {
        success: false as const,
        error: "Aynı çift taraflı muhasebe kaydı az önce işlendi (mükerrer kayıt engellendi).",
      };
    }

    await tx.ledgerTransaction.create({
      data: {
        transactionDate: txDate,
        description: input.description.trim(),
        departmentId: input.departmentId || null,
        studentId: input.studentId || null,
        referenceType,
        currency: input.currency || account.currency,
        exchangeRate: input.exchangeRate ? Number(input.exchangeRate) : 1,
        status: "POSTED",
        createdById: staff.id,
        lines: {
          create: isExpense
            ? [
                {
                  accountCode: "EXPENSE",
                  direction: "DEBIT",
                  amount,
                  currency: input.currency || account.currency,
                  notes: input.notes?.trim() || null,
                },
                {
                  accountId: account.id,
                  accountCode: assetCode,
                  direction: "CREDIT",
                  amount,
                  currency: input.currency || account.currency,
                  notes: input.notes?.trim() || null,
                },
              ]
            : [
                {
                  accountId: account.id,
                  accountCode: assetCode,
                  direction: "DEBIT",
                  amount,
                  currency: input.currency || account.currency,
                  notes: input.notes?.trim() || null,
                },
                {
                  accountCode: counterCode,
                  direction: "CREDIT",
                  amount,
                  currency: input.currency || account.currency,
                  isDeferredRevenue: input.kind === "DEFERRED_COLLECTION",
                  notes:
                    input.kind === "PASS_THROUGH"
                      ? `${input.notes ? input.notes + " · " : ""}Aktarılan tutar (gelir sayılmaz)`
                      : input.notes?.trim() || null,
                },
              ],
        },
      },
    });

    await tx.activityLog.create({
      data: {
        studentId: input.studentId || null,
        actorId: staff.id,
        actorName: staff.fullName,
        actorRole: staff.role,
        actionType: "LEDGER_ENTRY_CREATED",
        title: `Defter Hareketi: ${amount.toLocaleString("tr-TR")} ${input.currency || account.currency}`,
        description: input.description.trim(),
        metadata: {
          kind: input.kind,
          amount,
          currency: input.currency || account.currency,
          exchangeRate: input.exchangeRate ? Number(input.exchangeRate) : 1,
          accountId: account.id,
          accountName: account.name,
          notes: input.notes?.trim() || null,
        },
      },
    });

    return { success: true as const };
  });

  if (!result.success) return result;

  revalidatePath("/accounting/ledger");
  revalidatePath("/accounting/denetim");
  return { success: true };
}

// Recognize Deferred Revenue -> Earned Revenue (Kazanılmamış -> Kazanılmış gelir geçişi)
export async function recognizeDeferredRevenue(transactionId: string) {
  const staff = await requireAccounting();
  const now = new Date();
  try {
    await assertPeriodUnlocked(now);
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }

  const result = await prisma.$transaction(async (tx) => {
    await acquireTxLock(tx, `ledger_rec:${transactionId}`);

    const original = await tx.ledgerTransaction.findUnique({
      where: { id: transactionId },
      include: { lines: true },
    });
    if (!original || original.status === "VOIDED") {
      return { success: false as const, error: "Geçerli bir hareket bulunamadı." };
    }

    const deferredLine = original.lines.find(
      (l) => l.accountCode === "DEFERRED_REVENUE" && l.direction === "CREDIT",
    );
    if (!deferredLine) {
      return { success: false as const, error: "Bu harekette kazanılmamış gelir satırı yok." };
    }
    if (!deferredLine.isDeferredRevenue) {
      return { success: false as const, error: "Bu hareket zaten kazanılmış gelire aktarılmış." };
    }

    await tx.ledgerLine.update({
      where: { id: deferredLine.id },
      data: { isDeferredRevenue: false },
    });

    await tx.ledgerTransaction.create({
      data: {
        transactionDate: now,
        description: `Gelir Tahakkuku (Kazanılmış): ${original.description}`,
        departmentId: original.departmentId,
        studentId: original.studentId,
        referenceType: "REVENUE_RECOGNITION",
        referenceId: original.id,
        currency: original.currency,
        exchangeRate: original.exchangeRate,
        status: "POSTED",
        createdById: staff.id,
        lines: {
          create: [
            {
              accountCode: "DEFERRED_REVENUE",
              direction: "DEBIT",
              amount: deferredLine.amount,
              currency: original.currency,
            },
            {
              accountCode: "EARNED_REVENUE",
              direction: "CREDIT",
              amount: deferredLine.amount,
              currency: original.currency,
            },
          ],
        },
      },
    });

    await tx.activityLog.create({
      data: {
        studentId: original.studentId,
        actorId: staff.id,
        actorName: staff.fullName,
        actorRole: staff.role,
        actionType: "REVENUE_RECOGNIZED",
        title: `Gelir Tahakkuku: ${Number(deferredLine.amount).toLocaleString("tr-TR")} ${original.currency}`,
        description: original.description,
        metadata: {
          originalTransactionId: original.id,
          amount: Number(deferredLine.amount),
          currency: original.currency,
        },
      },
    });

    return { success: true as const };
  });

  if (!result.success) return result;

  revalidatePath("/accounting/ledger");
  revalidatePath("/accounting/denetim");
  return { success: true };
}

// Void instead of delete (Silme yerine iptal kaydı)
export async function voidLedgerTransaction(transactionId: string, voidReason: string) {
  const staff = await requireAccounting();
  if (!voidReason.trim()) {
    return { success: false, error: "İptal sebebi yazılması zorunludur." };
  }

  const result = await prisma.$transaction(async (tx) => {
    await acquireTxLock(tx, `ledger_void:${transactionId}`);

    const txRecord = await tx.ledgerTransaction.findUnique({
      where: { id: transactionId },
    });
    if (!txRecord) return { success: false as const, error: "Kayıt bulunamadı." };
    if (txRecord.status === "VOIDED") {
      return { success: false as const, error: "Bu kayıt zaten iptal edilmiş." };
    }

    try {
      await assertPeriodUnlocked(txRecord.transactionDate);
    } catch (err) {
      return { success: false as const, error: (err as Error).message };
    }

    await tx.ledgerTransaction.update({
      where: { id: transactionId },
      data: {
        status: "VOIDED",
        voidReason: voidReason.trim(),
      },
    });

    await tx.activityLog.create({
      data: {
        studentId: txRecord.studentId,
        actorId: staff.id,
        actorName: staff.fullName,
        actorRole: staff.role,
        actionType: "LEDGER_ENTRY_VOIDED",
        title: `Defter Kaydı İptal Edildi: ${txRecord.description}`,
        description: `İptal Sebebi: ${voidReason.trim()}`,
        metadata: {
          transactionId: txRecord.id,
          currency: txRecord.currency,
          reason: voidReason.trim(),
        },
      },
    });

    return { success: true as const };
  });

  if (!result.success) return result;

  revalidatePath("/accounting/ledger");
  revalidatePath("/accounting/denetim");
  return { success: true };
}

export async function toggleAccountingPeriodLock(input: {
  year: number;
  month: number;
  lock: boolean;
  notes?: string;
}) {
  const staff = await requireAccounting();
  await prisma.accountingPeriodLock.upsert({
    where: { year_month: { year: input.year, month: input.month } },
    create: {
      year: input.year,
      month: input.month,
      isLocked: input.lock,
      lockedById: staff.id,
      lockedAt: new Date(),
      notes: input.notes?.trim() || null,
    },
    update: {
      isLocked: input.lock,
      lockedById: staff.id,
      lockedAt: new Date(),
      notes: input.notes?.trim() || null,
    },
  });

  await prisma.activityLog.create({
    data: {
      actorId: staff.id,
      actorName: staff.fullName,
      actorRole: staff.role,
      actionType: "ACCOUNTING_PERIOD_LOCKED",
      title: `${input.month.toString().padStart(2, "0")}/${input.year} Dönemi ${input.lock ? "Kilitlendi" : "Kilidi Açıldı"}`,
      description: input.notes?.trim() || null,
      metadata: {
        year: input.year,
        month: input.month,
        isLocked: input.lock,
        notes: input.notes?.trim() || null,
      },
    },
  });

  revalidatePath("/accounting/ledger");
  revalidatePath("/accounting/denetim");
  return { success: true };
}
