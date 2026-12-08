// lib/accounting/financialAuditServer.ts
import { prisma } from "@/lib/prisma";
import {
  FINANCIAL_AUDIT_ACTION_TYPES,
  type FinancialAuditMetadata,
  type FinancialAuditRow,
} from "./financialAudit";

export async function fetchFinancialAuditRows(
  limit = 500,
): Promise<FinancialAuditRow[]> {
  const rows = await prisma.activityLog.findMany({
    where: {
      actionType: { in: [...FINANCIAL_AUDIT_ACTION_TYPES] },
    },
    include: {
      student: {
        select: {
          id: true,
          program: true,
          user: { select: { fullName: true } },
        },
      },
      actor: {
        select: {
          id: true,
          fullName: true,
          role: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return rows.map((row) => {
    const rawMeta =
      row.metadata &&
      typeof row.metadata === "object" &&
      !Array.isArray(row.metadata)
        ? (row.metadata as FinancialAuditMetadata)
        : null;

    return {
      id: row.id,
      actionType: row.actionType,
      title: row.title,
      description: row.description,
      actorId: row.actorId,
      actorName: row.actor?.fullName || row.actorName || "Sistem",
      actorRole: row.actor?.role || row.actorRole || null,
      studentId: row.studentId,
      studentName: row.student?.user.fullName || null,
      studentProgram: row.student?.program || null,
      metadata: rawMeta,
      createdAt: row.createdAt.toISOString(),
    };
  });
}
