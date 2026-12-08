// app/(crm)/accounting/page.tsx
import { requireAccounting } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { fetchFinancialAuditRows } from "@/lib/accounting/financialAuditServer";
import {
  getInstallmentPaidAmount,
  getInstallmentRemainingAmount,
} from "@/lib/utils/currency";
import type {
  AccountingEntryRow,
  AccountingInstallmentRow,
} from "@/components/crm/accounting/types";
import type { FinancialAccountOption } from "@/components/crm/students/InstallmentCollectModal";
import AccountingClient from "./AccountingClient";

export const dynamic = "force-dynamic";

export default async function AccountingPage() {
  const user = await requireAccounting();
  const isAdmin = user.role === "ADMIN";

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
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          type: true,
          currency: true,
          bankName: true,
        },
        orderBy: { createdAt: "asc" },
      }),
    ]);

  const entries: AccountingEntryRow[] = rawEntries.map((e) => ({
    id: e.id,
    type: e.type,
    category: e.category,
    studentId: e.studentId,
    studentName: e.student?.user.fullName || null,
    installmentId: e.installmentId,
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

  for (const stu of students) {
    let studentPaidCount = 0;
    let studentTotalCount = 0;

    for (const pay of stu.payments) {
      for (const inst of pay.installments) {
        studentTotalCount += 1;
        if (inst.isPaid) studentPaidCount += 1;
      }
    }

    for (const pay of stu.payments) {
      for (const inst of pay.installments) {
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
        const isOverdueRow =
          !inst.isPaid && remAmt > 0.01 && dueMs < serverNow.getTime();

        installments.push({
          id: inst.id,
          paymentId: pay.id,
          paymentDescription: pay.description,
          studentId: stu.id,
          studentName: stu.user.fullName,
          program: stu.program,
          advisorId: stu.advisorId,
          advisorName: stu.advisor?.fullName || null,
          studentPaidCount,
          studentTotalCount,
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
  }

  installments.sort((a, b) => {
    if (a.isPaid !== b.isPaid) return a.isPaid ? 1 : -1;
    if (!a.isPaid && a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    return a.dueDate.localeCompare(b.dueDate);
  });

  const financialAccounts: FinancialAccountOption[] = rawAccounts.map((a) => ({
    id: a.id,
    name: a.name,
    type: a.type,
    currency: a.currency,
    bankName: a.bankName,
  }));

  const auditEvents = isAdmin ? await fetchFinancialAuditRows(500) : [];

  return (
    <AccountingClient
      serverNowIso={serverNowIso}
      entries={entries}
      installments={installments}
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
      isAdmin={isAdmin}
      auditEvents={auditEvents}
    />
  );
}
