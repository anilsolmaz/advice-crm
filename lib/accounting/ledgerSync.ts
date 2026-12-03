// lib/accounting/ledgerSync.ts
import type { Currency, Prisma, Program } from "@prisma/client";

async function findTargetAccount(
  tx: Prisma.TransactionClient,
  currency: Currency,
  paymentMethod?: string | null,
) {
  const preferredType = paymentMethod === "CASH" ? "CASH" : "BANK";
  const exact = await tx.financialAccount.findFirst({
    where: { isActive: true, currency, type: preferredType },
    orderBy: { createdAt: "asc" },
  });
  if (exact) return exact;

  return tx.financialAccount.findFirst({
    where: { isActive: true, currency },
    orderBy: { createdAt: "asc" },
  });
}

async function findDepartmentIdForProgram(
  tx: Prisma.TransactionClient,
  program?: Program | null,
): Promise<string | null> {
  if (!program) return null;
  const keyword =
    program === "WORK_AND_TRAVEL"
      ? "Work"
      : program === "ACADEMY"
      ? "Akademi"
      : program === "LANGUAGE_SCHOOL"
      ? "Dil"
      : program === "SUMMER_CAMP"
      ? "Yaz"
      : "Vize";

  const dept = await tx.department.findFirst({
    where: {
      isActive: true,
      name: { contains: keyword, mode: "insensitive" },
    },
    select: { id: true },
  });
  return dept?.id ?? null;
}

export async function syncInstallmentToLedger(
  tx: Prisma.TransactionClient,
  params: {
    installmentId: string;
    studentId: string;
    program?: Program | null;
    amount: number;
    currency: Currency;
    paymentMethod?: string | null;
    description: string;
    isPaid: boolean;
    actorId: string;
  },
) {
  if (!params.isPaid) {
    await tx.ledgerTransaction.updateMany({
      where: {
        referenceType: "INSTALLMENT",
        referenceId: params.installmentId,
        status: "POSTED",
      },
      data: {
        status: "VOIDED",
        voidReason: "Taksit tahsilatı geri alındı",
      },
    });
    return;
  }

  const existing = await tx.ledgerTransaction.findFirst({
    where: {
      referenceType: "INSTALLMENT",
      referenceId: params.installmentId,
      status: "POSTED",
    },
    select: { id: true },
  });
  if (existing) return;

  const [account, departmentId] = await Promise.all([
    findTargetAccount(tx, params.currency, params.paymentMethod),
    findDepartmentIdForProgram(tx, params.program),
  ]);

  const assetCode = account?.type === "CASH" ? "CASH" : "BANK";
  const amount = Number(params.amount);

  await tx.ledgerTransaction.create({
    data: {
      transactionDate: new Date(),
      description: params.description,
      departmentId,
      studentId: params.studentId,
      referenceType: "INSTALLMENT",
      referenceId: params.installmentId,
      currency: params.currency,
      exchangeRate: 1,
      status: "POSTED",
      createdById: params.actorId,
      lines: {
        create: [
          {
            accountId: account?.id ?? null,
            accountCode: assetCode,
            direction: "DEBIT",
            amount,
            currency: params.currency,
            notes: "Öğrenci taksit tahsilatından otomatik işlendi",
          },
          {
            accountCode: "EARNED_REVENUE",
            direction: "CREDIT",
            amount,
            currency: params.currency,
            notes: "Öğrenci taksit tahsilatından otomatik işlendi",
          },
        ],
      },
    },
  });
}

export async function syncCommissionToLedger(
  tx: Prisma.TransactionClient,
  params: {
    referenceId: string;
    studentId: string;
    program?: Program | null;
    description: string;
    amount: number;
    currency: Currency;
    active: boolean;
    actorId: string;
  },
) {
  const existingPosted = await tx.ledgerTransaction.findFirst({
    where: {
      referenceType: "COMMISSION_INVOICE",
      referenceId: params.referenceId,
      status: "POSTED",
    },
    include: { lines: true },
  });

  const amount = Number(params.amount) || 0;

  if (!params.active || amount <= 0) {
    if (existingPosted) {
      await tx.ledgerTransaction.updateMany({
        where: {
          referenceType: "COMMISSION_INVOICE",
          referenceId: params.referenceId,
          status: "POSTED",
        },
        data: {
          status: "VOIDED",
          voidReason: "Komisyon satışı iptal edildi veya sıfırlandı",
        },
      });
    }
    return;
  }

  const existingAmount = existingPosted?.lines.find((l) => l.direction === "DEBIT")?.amount;
  if (existingPosted && existingAmount && Number(existingAmount) === amount) {
    return;
  }

  if (existingPosted) {
    await tx.ledgerTransaction.update({
      where: { id: existingPosted.id },
      data: {
        status: "VOIDED",
        voidReason: "Komisyon tutarı güncellendi",
      },
    });
  }

  const [account, departmentId] = await Promise.all([
    findTargetAccount(tx, params.currency, "BANK_TRANSFER"),
    findDepartmentIdForProgram(tx, params.program),
  ]);

  await tx.ledgerTransaction.create({
    data: {
      transactionDate: new Date(),
      description: params.description,
      departmentId,
      studentId: params.studentId,
      referenceType: "COMMISSION_INVOICE",
      referenceId: params.referenceId,
      currency: params.currency,
      exchangeRate: 1,
      status: "POSTED",
      createdById: params.actorId,
      lines: {
        create: [
          {
            accountId: account?.id ?? null,
            accountCode: account?.type === "CASH" ? "CASH" : "BANK",
            direction: "DEBIT",
            amount,
            currency: params.currency,
            notes: "Komisyon gelirinden otomatik işlendi",
          },
          {
            accountCode: "EARNED_REVENUE",
            direction: "CREDIT",
            amount,
            currency: params.currency,
            notes: "Komisyon gelirinden otomatik işlendi",
          },
        ],
      },
    },
  });
}
