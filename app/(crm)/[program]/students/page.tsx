// app/(crm)/[program]/students/page.tsx
// Program-specific registered students directory
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { getProgramFromSlug, PROGRAM_TITLES } from "@/lib/utils/programs";
import { PROGRAM_LABELS } from "@/types/crm";
import { Users, CheckCircle2, Clock, FileText, AlertCircle } from "lucide-react";
import { StudentTable } from "@/components/crm/students/StudentTable";
import type { StudentTableRowData } from "@/components/crm/students/StudentTable";
import { ProgramBadge } from "@/components/crm/common/ProgramBadge";

export const dynamic = "force-dynamic";

interface Props {
  params: {
    program: string;
  };
}

export default async function ProgramStudentsPage({ params }: Props) {
  const user = await requireStaff();
  const programEnum = getProgramFromSlug(params.program);

  if (!programEnum) {
    notFound();
  }

  const allowed = user.advisorProfile?.allowedPrograms ?? [];
  const canViewAll = user.advisorProfile?.canViewAllLeads ?? true;
  const canViewProgramAll =
    user.role === "ADMIN" ||
    user.role === "ACCOUNTING" ||
    (canViewAll && (allowed.length === 0 || allowed.includes(programEnum)));

  const whereClause = {
    program: programEnum,
    ...(canViewProgramAll ? {} : { advisorId: user.id }),
  };

  const [students, seasons] = await Promise.all([
    prisma.student.findMany({
      where: whereClause,
      include: {
        user: true,
        advisor: {
          select: {
            id: true,
            fullName: true,
          },
        },
        profile: true,
        watDetail: true,
        academyDetail: true,
        languageDetail: true,
        summerCampDetail: true,
        visaDetail: true,
        documents: true,
        advisorNotes: {
          include: {
            author: {
              select: {
                fullName: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        },
        payments: {
          include: {
            installments: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    }),
    programEnum === "WORK_AND_TRAVEL"
      ? prisma.season.findMany({
          where: { program: "WORK_AND_TRAVEL", isActive: true },
          orderBy: { year: "desc" },
        })
      : Promise.resolve([]),
  ]);

  const totalCount = students.length;
  const activeCount = students.filter((s) => s.isActive).length;
  const withProfileCount = students.filter((s) => s.profile?.nationalId).length;

  const tableData: StudentTableRowData[] = students.map((s) => {
    const payment = s.payments[0];
    let paymentSummary;
    if (payment) {
      const total = Number(payment.totalAmount);
      const paid = payment.installments
        .filter((inst) => inst.isPaid)
        .reduce((sum, inst) => sum + Number(inst.amount), 0);
      paymentSummary = {
        total,
        paid,
        currency: payment.currency,
        isFullyPaid: payment.status === "PAID" || paid >= total,
      };
    }

    return {
      id: s.id,
      userId: s.userId,
      fullName: s.user.fullName,
      email: s.user.email,
      phone: s.user.phone,
      program: s.program,
      termYear: s.termYear,
      enrollmentLabel: s.enrollmentLabel,
      isActive: s.isActive,
      advisorName: s.advisor?.fullName ?? null,
      universityName: s.profile?.universityName ?? null,
      paymentSummary,
      createdAt: s.createdAt,
      fullDetail: {
        student: {
          id: s.id,
          userId: s.userId,
          leadId: s.leadId,
          advisorId: s.advisorId,
          advisorName: s.advisor?.fullName ?? null,
          program: s.program,
          isActive: s.isActive,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
          user: s.user,
          profile: s.profile as any,
        },
        watDetail: s.watDetail as any,
        academyDetail: s.academyDetail as any,
        languageDetail: s.languageDetail as any,
        summerCampDetail: s.summerCampDetail as any,
        visaDetail: s.visaDetail as any,
        documents: s.documents as any,
        payments: s.payments as any,
        notes: s.advisorNotes.map((n) => ({
          id: n.id,
          studentId: n.studentId,
          authorId: n.authorId,
          authorName: n.author.fullName,
          note: n.note,
          isPinned: n.isPinned,
          createdAt: n.createdAt,
        })),
      },
    };
  });

  const title = PROGRAM_TITLES[params.program] || PROGRAM_LABELS[programEnum];

  return (
    <div className="space-y-4">
      {/* ── Minimal Compact Header (Focus on Table per WAT P1.3) ────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ProgramBadge program={programEnum} showIcon size="md" />
          <h1 className="text-lg font-bold tracking-tight text-slate-900">
            {title} — Kayıtlı Öğrenciler
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 shadow-2xs">
            <Users className="h-3.5 w-3.5 text-brand-600" />
            Toplam: <strong>{totalCount}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 font-semibold text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            Aktif: <strong>{activeCount}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50/70 px-2.5 py-1 font-semibold text-purple-800">
            <FileText className="h-3.5 w-3.5 text-purple-600" />
            Profil Tamam: <strong>{withProfileCount}</strong>
          </span>
        </div>
      </div>

      {/* ── Table Section ───────────────────────────────────────────────── */}
      <StudentTable
        students={tableData}
        programFilter={programEnum}
        seasons={seasons.map((s) => ({
          id: s.id,
          name: s.name,
          year: s.year,
          isDefault: s.isDefault,
        }))}
        isAdmin={user.role === "ADMIN"}
      />
    </div>
  );
}
