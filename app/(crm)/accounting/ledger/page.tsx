// app/(crm)/accounting/ledger/page.tsx
import { prisma } from "@/lib/prisma";
import { requireAccounting } from "@/lib/auth/session";
import {
  LedgerWorkspaceClient,
  type LedgerAccountRow,
  type LedgerTransactionRow,
  type PeriodLockRow,
} from "@/components/crm/accounting/LedgerWorkspaceClient";

export const dynamic = "force-dynamic";

export default async function AccountingLedgerPage() {
  await requireAccounting();

  const [departments, accounts, transactions, periodLocks, students] = await Promise.all([
    prisma.department.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.financialAccount.findMany({
      where: { isActive: true },
      orderBy: [{ type: "asc" }, { name: "asc" }],
      include: {
        ledgerLines: {
          where: { transaction: { status: "POSTED" } },
          select: { direction: true, amount: true },
        },
      },
    }),
    prisma.ledgerTransaction.findMany({
      orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
      take: 150,
      include: {
        department: { select: { id: true, name: true } },
        student: { include: { user: { select: { fullName: true } } } },
        lines: {
          include: { account: { select: { id: true, name: true } } },
        },
      },
    }),
    prisma.accountingPeriodLock.findMany({
      orderBy: [{ year: "desc" }, { month: "desc" }],
      include: { lockedBy: { select: { fullName: true } } },
    }),
    prisma.student.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { user: { select: { fullName: true } } },
    }),
  ]);

  // Compute every account balance purely from POSTED LedgerLines (never stored balance!)
  const serializedAccounts: LedgerAccountRow[] = accounts.map((acc) => {
    const isLiability = acc.type === "CREDIT_CARD" || acc.type === "LOAN";
    const balance = acc.ledgerLines.reduce((sum, line) => {
      const amt = Number(line.amount);
      if (isLiability) {
        return sum + (line.direction === "CREDIT" ? amt : -amt);
      }
      return sum + (line.direction === "DEBIT" ? amt : -amt);
    }, 0);

    return {
      id: acc.id,
      name: acc.name,
      type: acc.type,
      bankName: acc.bankName,
      iban: acc.iban,
      currency: acc.currency,
      creditLimit: acc.creditLimit ? Number(acc.creditLimit) : null,
      balance,
    };
  });

  const serializedTransactions: LedgerTransactionRow[] = transactions.map((t) => {
    const totalAmount = t.lines
      .filter((l) => l.direction === "DEBIT")
      .reduce((sum, l) => sum + Number(l.amount), 0);

    const hasOpenDeferred = t.lines.some(
      (l) => l.accountCode === "DEFERRED_REVENUE" && l.direction === "CREDIT" && l.isDeferredRevenue,
    );

    const primaryAccountName =
      t.lines.find((l) => l.account)?.account?.name || "Yevmiye / Mahsup";

    const mainCode =
      t.lines.find((l) =>
        ["EXPENSE", "DEFERRED_REVENUE", "EARNED_REVENUE", "PASS_THROUGH"].includes(
          l.accountCode,
        ),
      )?.accountCode || "OTHER";

    return {
      id: t.id,
      transactionDate: t.transactionDate.toISOString(),
      description: t.description,
      departmentId: t.departmentId,
      departmentName: t.department?.name || "Genel",
      studentId: t.studentId,
      studentName: t.student?.user.fullName || null,
      currency: t.currency,
      amount: totalAmount,
      status: t.status,
      voidReason: t.voidReason,
      accountName: primaryAccountName,
      categoryCode: mainCode,
      hasOpenDeferred,
      lines: t.lines.map((l) => ({
        id: l.id,
        accountCode: l.accountCode,
        accountName: l.account?.name || null,
        direction: l.direction,
        amount: Number(l.amount),
        isDeferredRevenue: l.isDeferredRevenue,
        notes: l.notes,
      })),
    };
  });

  const serializedLocks: PeriodLockRow[] = periodLocks.map((p) => ({
    id: p.id,
    year: p.year,
    month: p.month,
    isLocked: p.isLocked,
    lockedByName: p.lockedBy?.fullName || "Yönetici",
    lockedAt: p.lockedAt.toISOString(),
    notes: p.notes,
  }));

  return (
    <LedgerWorkspaceClient
      departments={departments.map((d) => ({ id: d.id, name: d.name }))}
      accounts={serializedAccounts}
      transactions={serializedTransactions}
      periodLocks={serializedLocks}
      students={students.map((s) => ({
        id: s.id,
        fullName: s.user.fullName,
        program: s.program,
      }))}
    />
  );
}
