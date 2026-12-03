// app/(crm)/leads/page.tsx
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import LeadsPageClient from "./LeadsPageClient";
import type { CRMLeadRow } from "@/types/crm";

export const dynamic = "force-dynamic";

function mapTabParam(raw?: string): "ALL" | "TODAY" | "OVERDUE" | "NEVER_CALLED" | "CALLED" {
  switch ((raw || "").toLowerCase()) {
    case "today":
      return "TODAY";
    case "overdue":
      return "OVERDUE";
    case "never_called":
      return "NEVER_CALLED";
    case "called":
      return "CALLED";
    default:
      return "ALL";
  }
}

export default async function LeadsPage({
  searchParams,
}: {
  searchParams?: { tab?: string; search?: string; new?: string; program?: string };
}) {
  const user = await requireStaff();

  const allowed = user.advisorProfile?.allowedPrograms ?? [];
  const canViewAll = user.advisorProfile?.canViewAllLeads ?? true;

  const whereClause =
    user.role === "ADMIN" || user.role === "ACCOUNTING"
      ? {}
      : canViewAll && allowed.length > 0
      ? { OR: [{ advisorId: user.id }, { program: { in: allowed } }] }
      : canViewAll
      ? {}
      : { advisorId: user.id };

  const [rawLeads, advisors] = await Promise.all([
    prisma.lead.findMany({
      where: whereClause,
      orderBy: [{ followUpAt: "asc" }, { createdAt: "desc" }],
      include: {
        advisor: {
          select: { id: true, fullName: true },
        },
      },
    }),
    prisma.user.findMany({
      where: { role: { in: ["ADMIN", "ADVISOR"] }, isActive: true },
      select: { id: true, fullName: true },
      orderBy: { fullName: "asc" },
    }),
  ]);

  const leads: CRMLeadRow[] = rawLeads.map((l) => ({
    id: l.id,
    fullName: l.fullName,
    email: l.email,
    phone: l.phone,
    status: l.status,
    program: l.program,
    source: l.source,
    advisorId: l.advisorId,
    advisorName: l.advisor?.fullName ?? null,
    sponsor: l.sponsor,
    city: l.city,
    gender: l.gender,
    avatarUrl: l.avatarUrl,
    visaStatus: l.visaStatus,
    notes: l.notes,
    followUpAt: l.followUpAt,
    lastContactedAt: l.lastContactedAt,
    lastCallOutcome: l.lastCallOutcome,
    callCount: l.callCount,
    createdAt: l.createdAt,
  }));

  return (
    <LeadsPageClient
      initialLeads={leads}
      advisors={advisors}
      initialCallTab={mapTabParam(searchParams?.tab)}
      initialSearch={searchParams?.search || ""}
      openNewModal={searchParams?.new === "1"}
      newModalProgram={searchParams?.program || "WORK_AND_TRAVEL"}
    />
  );
}
