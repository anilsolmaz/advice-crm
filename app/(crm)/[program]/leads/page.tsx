// app/(crm)/[program]/leads/page.tsx
import { notFound } from "next/navigation";
import Link from "next/link";
import { Plus, Users, UserCheck, Clock, CheckCircle2 } from "lucide-react";
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { getProgramFromSlug, PROGRAM_TITLES } from "@/lib/utils/programs";
import { PROGRAM_LABELS } from "@/types/crm";
import { ProgramBadge } from "@/components/crm/common/ProgramBadge";
import { LeadTable } from "@/components/crm/leads/LeadTable";
import type { CRMLeadRow } from "@/types/crm";

export const dynamic = "force-dynamic";

interface Props {
  params: {
    program: string;
  };
  searchParams?: {
    tab?: string;
    search?: string;
  };
}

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

export default async function ProgramLeadsPage({ params, searchParams }: Props) {
  const user = await requireStaff();
  const programEnum = getProgramFromSlug(params.program);

  if (!programEnum) {
    notFound();
  }

  const canViewAll = user.advisorProfile?.canViewAllLeads ?? true;
  const whereClause = {
    program: programEnum,
    ...(user.role === "ADVISOR" && !canViewAll ? { advisorId: user.id } : {}),
  };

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

  const totalCount = leads.length;
  const interestedCount = leads.filter((l) => l.status === "INTERESTED").length;
  const consideringCount = leads.filter(
    (l) => l.status === "CONSIDERING_NEXT_YEAR",
  ).length;
  const registeredCount = leads.filter((l) => l.status === "REGISTERED").length;

  const title = PROGRAM_TITLES[params.program] || PROGRAM_LABELS[programEnum];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ProgramBadge program={programEnum} showIcon size="md" />
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-900">
            {title} — Aday Dataları &amp; Çağrı Takibi
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Reklamlar, formlar ve doğrudan başvurulardan gelen potansiyel öğrenci adayları.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Toplam Aday
            </span>
            <span className="rounded-lg bg-brand-50 p-2 text-brand-600">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{totalCount}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              İlgileniyor
            </span>
            <span className="rounded-lg bg-sky-50 p-2 text-sky-600">
              <UserCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {interestedCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Gelecek Sezon
            </span>
            <span className="rounded-lg bg-amber-50 p-2 text-amber-600">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {consideringCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Kesin Kayıt
            </span>
            <span className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {registeredCount}
          </p>
        </div>
      </div>

      <LeadTable
        leads={leads}
        program={programEnum}
        advisors={advisors}
        initialCallTab={mapTabParam(searchParams?.tab)}
        initialSearch={searchParams?.search || ""}
      />
    </div>
  );
}
