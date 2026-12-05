// app/(crm)/accounting/page.tsx
import type { Currency } from "@prisma/client";
import { requireAccounting } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { CURRENCY_ORDER } from "@/lib/accounting/currencySummary";
import {
  getInstallmentPaidAmount,
  getInstallmentRemainingAmount,
} from "@/lib/utils/currency";
import type {
  AccountingEntryRow,
  AccountingInstallmentRow,
  FinancialAccountRow,
  StudentCariRow,
  StudentCariStatus,
} from "@/components/crm/accounting/types";
import AccountingClient from "./AccountingClient";

export const dynamic = "force-dynamic";

export default async function AccountingPage() {
  await requireAccounting();

  const serverNow = new Date();
  const serverNowIso = serverNow.toISOString();
  const serverTodayUtcMs = Date.UTC(
    serverNow.getUTCFullYear(),
    serverNow.getUTCMonth(),
    serverNow.getUTCDate(),
  );

  const [rawEntries, students, schools, advisors, rawAccounts] =
    await Promise.all([
      prisma.accountingEntry.findMany({
        include: {
          student: { include: { user: true } },
          partnerSchool: true,
          advisor: { select: { id: true, fullName: true } },
        },
        orderBy: { transactionDate: "desc" },
      }),
      prisma.student.findMany({
        include: {
          user: true,
          advisor: { select: { id: true, fullName: true } },
          payments: {
            include: {
              installments: { orderBy: { sequence: "asc" } },
            },
            orderBy: { createdAt: "desc" },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.partnerSchool.findMany({
        orderBy: { name: "asc" },
      }),
      prisma.user.findMany({
        where: {
          role: { in: ["ADMIN", "ADVISOR", "ACCOUNTING"] },
          isActive: true,
        },
        select: { id: true, fullName: true },
        orderBy: { fullName: "asc" },
      }),
      prisma.financialAccount.findMany({
        include: {
          ledgerLines: {
            where: { transaction: { status: "POSTED" } },
            select: { direction: true, amount: true, currency: true },
          },
        },
        orderBy: [{ isActive: "desc" }, { type: "asc" }, { createdAt: "asc" }],
      }),
    ]);

  const entries: AccountingEntryRow[] = rawEntries.map((e) => ({
    id: e.id,
    type: e.type,
    category: e.category,
    studentId: e.studentId,
    studentName: e.student?.user.fullName || null,
    installmentId: e.installmentId,
    accountId: e.accountId,
    partnerSchoolId: e.partnerSchoolId,
    partnerSchoolName: e.partnerSchool?.name || null,
    partnerSchoolCountry: e.partnerSchool?.country || null,
    advisorId: e.advisorId,
    advisorName: e.advisor?.fullName || null,
    description: e.description,
    amount: Number(e.amount),
    currency: e.currency,
    paymentMethod: e.paymentMethod,
    originalCurrency: e.originalCurrency,
    originalAmount: e.originalAmount ? Number(e.originalAmount) : null,
    exchangeRate: e.exchangeRate ? Number(e.exchangeRate) : null,
    weeksSold: e.weeksSold,
    grossAmount: e.grossAmount ? Number(e.grossAmount) : null,
    netAmount: e.netAmount ? Number(e.netAmount) : null,
    transactionDate: e.transactionDate.toISOString(),
    isPaid: e.isPaid,
    notes: e.notes,
  }));

  const installments: AccountingInstallmentRow[] = [];
  const studentSummaries: StudentCariRow[] = [];

  for (const stu of students) {
    const currencyMap = new Map<
      Currency,
      { contracted: number; paid: number; remaining: number }
    >();
    let paidInstallments = 0;
    let totalInstallments = 0;
    let overdueCount = 0;
    let nextDueDateMs: number | null = null;

    for (const pay of stu.payments) {
      if (pay.installments.length === 0) {
        const cur = pay.currency;
        const prev = currencyMap.get(cur) || {
          contracted: 0,
          paid: 0,
          remaining: 0,
        };
        const tot = Number(pay.totalAmount);
        prev.contracted += tot;
        if (pay.status === "PAID") {
          prev.paid += tot;
        } else {
          prev.remaining += tot;
        }
        currencyMap.set(cur, prev);
        continue;
      }

      for (const inst of pay.installments) {
        totalInstallments += 1;
        const amt = Number(inst.amount);
        const paidAmt = getInstallmentPaidAmount(inst);
        const remAmt = getInstallmentRemainingAmount(inst);
        const dueMs = inst.dueDate.getTime();
        const dueDayUtcMs = Date.UTC(
          inst.dueDate.getUTCFullYear(),
          inst.dueDate.getUTCMonth(),
          inst.dueDate.getUTCDate(),
        );
        const daysDelta = Math.round(
          (serverTodayUtcMs - dueDayUtcMs) / 86_400_000,
        );
        const isOverdueRow = !inst.isPaid && remAmt > 0.01 && dueMs < serverNow.getTime();

        if (inst.isPaid) {
          paidInstallments += 1;
        } else {
          if (isOverdueRow) overdueCount += 1;
          if (nextDueDateMs === null || dueMs < nextDueDateMs) {
            nextDueDateMs = dueMs;
          }
        }

        const cur = inst.currency;
        const prev = currencyMap.get(cur) || {
          contracted: 0,
          paid: 0,
          remaining: 0,
        };
        prev.contracted += amt;
        prev.paid += paidAmt;
        prev.remaining += remAmt;
        currencyMap.set(cur, prev);

        installments.push({
          id: inst.id,
          paymentId: pay.id,
          paymentDescription: pay.description,
          studentId: stu.id,
          studentName: stu.user.fullName,
          program: stu.program,
          advisorId: stu.advisorId,
          advisorName: stu.advisor?.fullName || null,
          sequence: inst.sequence,
          amount: amt,
          paidAmount: paidAmt,
          remainingAmount: remAmt,
          currency: inst.currency,
          dueDate: inst.dueDate.toISOString(),
          isPaid: inst.isPaid,
          isOverdue: isOverdueRow,
          daysDelta,
          paidAt: inst.paidAt ? inst.paidAt.toISOString() : null,
          paidCurrency: inst.paidCurrency,
          paidOriginalAmt: inst.paidOriginalAmt
            ? Number(inst.paidOriginalAmt)
            : null,
          exchangeRate: inst.exchangeRate ? Number(inst.exchangeRate) : null,
          paymentMethod: inst.paymentMethod,
          notes: inst.notes,
        });
      }
    }

    const currencyStats = CURRENCY_ORDER.filter((c) => currencyMap.has(c)).map(
      (c) => {
        const s = currencyMap.get(c)!;
        return {
          currency: c,
          contracted: Math.round(s.contracted * 100) / 100,
          paid: Math.round(s.paid * 100) / 100,
          remaining: Math.round(s.remaining * 100) / 100,
        };
      },
    );

    const totalRemaining = currencyStats.reduce((s, c) => s + c.remaining, 0);
    let status: StudentCariStatus = "NO_PLAN";
    if (currencyStats.length > 0) {
      if (totalRemaining <= 0.01) status = "COMPLETED";
      else if (overdueCount > 0) status = "OVERDUE";
      else status = "DEBTOR";
    }

    studentSummaries.push({
      studentId: stu.id,
      studentName: stu.user.fullName,
      program: stu.program,
      advisorId: stu.advisorId,
      advisorName: stu.advisor?.fullName || null,
      currencyStats,
      paidInstallments,
      totalInstallments,
      overdueCount,
      nextDueDate: nextDueDateMs ? new Date(nextDueDateMs).toISOString() : null,
      status,
    });
  }

  // Sort installments: unpaid & overdue first (earliest dueDate first), then paid (latest paidAt/dueDate first)
  installments.sort((a, b) => {
    if (a.isPaid !== b.isPaid) return a.isPaid ? 1 : -1;
    if (!a.isPaid && a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    return a.dueDate.localeCompare(b.dueDate);
  });

  // Sort student cari: OVERDUE first, then DEBTOR, then COMPLETED, then NO_PLAN
  const statusRank: Record<StudentCariStatus, number> = {
    OVERDUE: 0,
    DEBTOR: 1,
    COMPLETED: 2,
    NO_PLAN: 3,
  };
  studentSummaries.sort((a, b) => {
    const diff = statusRank[a.status] - statusRank[b.status];
    if (diff !== 0) return diff;
    return a.studentName.localeCompare(b.studentName, "tr");
  });

  // Build FinancialAccount summary combining LedgerLines & linked AccountingEntries
  const entryStatsByAccount = new Map<string, { net: number; count: number }>();
  for (const e of entries) {
    if (!e.accountId) continue;
    const prev = entryStatsByAccount.get(e.accountId) || { net: 0, count: 0 };
    const signed = e.type === "EXPENSE" ? -e.amount : e.amount;
    prev.net = Math.round((prev.net + signed) * 100) / 100;
    prev.count += 1;
    entryStatsByAccount.set(e.accountId, prev);
  }

  const financialAccounts: FinancialAccountRow[] = rawAccounts.map((acc) => {
    let ledgerBalance = 0;
    for (const line of acc.ledgerLines) {
      const amt = Number(line.amount);
      ledgerBalance += line.direction === "DEBIT" ? amt : -amt;
    }
    const entryStats = entryStatsByAccount.get(acc.id) || { net: 0, count: 0 };
    return {
      id: acc.id,
      name: acc.name,
      type: acc.type,
      bankName: acc.bankName,
      iban: acc.iban,
      currency: acc.currency,
      isActive: acc.isActive,
      ledgerBalance: Math.round(ledgerBalance * 100) / 100,
      entryNet: entryStats.net,
      entryCount: entryStats.count,
    };
  });

  return (
    <AccountingClient
      serverNowIso={serverNowIso}
      entries={entries}
      installments={installments}
      studentSummaries={studentSummaries}
      financialAccounts={financialAccounts}
      students={students.map((s) => ({
        id: s.id,
        fullName: s.user.fullName,
      }))}
      schools={schools.map((sc) => ({
        id: sc.id,
        name: sc.name,
        country: sc.country,
      }))}
      advisors={advisors}
    />
  );
}
