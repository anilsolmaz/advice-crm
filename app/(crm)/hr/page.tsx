// app/(crm)/hr/page.tsx
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/auth/session";
import { autoCloseStaleShifts } from "@/actions/crm/hr";
import {
  HrWorkspaceClient,
  type HrAdvisorMetric,
  type HrLeaveRow,
  type HrActiveShiftRow,
  type HrBottleneckItem,
} from "@/components/crm/hr/HrWorkspaceClient";

export const dynamic = "force-dynamic";

// Turkish Labor Law tenure-based annual leave entitlement (4857 sayılı İş Kanunu)
function calcAnnualLeaveEntitlement(hireDate: Date | null, createdAt: Date): number {
  const ref = hireDate || createdAt;
  const years = (Date.now() - ref.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
  if (years >= 15) return 26;
  if (years >= 5) return 20;
  return 14;
}

export default async function HrPage() {
  const staff = await requireStaff();
  if (staff.role !== "ADMIN") {
    redirect("/profile");
  }
  await autoCloseStaleShifts();

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [
    staffUsers,
    myOpenShift,
    activeShifts,
    monthShifts,
    leaveRequests,
    overdueLeads,
    staleApps,
    staleDocs,
  ] = await Promise.all([
    prisma.user.findMany({
      where: { role: { in: ["ADMIN", "ADVISOR", "ACCOUNTING"] }, isActive: true },
      orderBy: { fullName: "asc" },
      include: {
        advisorProfile: true,
        _count: {
          select: {
            studentsAsAdvisor: true,
            leadsAsAdvisor: true,
            leadCallLogs: true,
          },
        },
        assignedTasks: {
          select: { status: true },
        },
      },
    }),
    prisma.workShift.findFirst({
      where: { userId: staff.id, endedAt: null },
    }),
    prisma.workShift.findMany({
      where: { endedAt: null },
      include: { user: { select: { id: true, fullName: true, role: true } } },
      orderBy: { startedAt: "asc" },
    }),
    prisma.workShift.findMany({
      where: { startedAt: { gte: startOfMonth } },
      select: {
        userId: true,
        startedAt: true,
        endedAt: true,
        breakMinutes: true,
      },
    }),
    prisma.leaveRequest.findMany({
      orderBy: [{ status: "asc" }, { startDate: "desc" }],
      take: 60,
      include: {
        user: { select: { id: true, fullName: true } },
        reviewer: { select: { fullName: true } },
      },
    }),
    prisma.lead.findMany({
      where: {
        status: { notIn: ["REGISTERED", "UNINTERESTED", "NOT_CONSIDERING"] },
        followUpAt: { lt: now },
      },
      orderBy: { followUpAt: "asc" },
      take: 15,
      include: { advisor: { select: { fullName: true } } },
    }),
    prisma.academicApplication.findMany({
      where: {
        status: { notIn: ["ENROLLED", "REJECTED", "APPLICATION_DROPPED"] },
        lastUpdatedAt: { lt: sevenDaysAgo },
      },
      orderBy: { lastUpdatedAt: "asc" },
      take: 15,
      include: {
        student: {
          include: {
            user: { select: { fullName: true } },
            advisor: { select: { fullName: true } },
          },
        },
      },
    }),
    prisma.document.findMany({
      where: {
        verificationStatus: "PENDING",
        createdAt: { lt: sevenDaysAgo },
      },
      orderBy: { createdAt: "asc" },
      take: 15,
      include: {
        student: {
          include: {
            user: { select: { fullName: true } },
            advisor: { select: { fullName: true } },
          },
        },
      },
    }),
  ]);

  // Compute monthly worked hours per user
  const hoursByUser: Record<string, number> = {};
  for (const s of monthShifts) {
    const end = s.endedAt || now;
    const netMinutes = Math.max(
      0,
      (end.getTime() - s.startedAt.getTime()) / 60000 - s.breakMinutes,
    );
    hoursByUser[s.userId] = (hoursByUser[s.userId] || 0) + netMinutes / 60;
  }

  // Compute approved annual leave days per user in current year
  const usedAnnualByUser: Record<string, number> = {};
  for (const l of leaveRequests) {
    if (
      l.type === "ANNUAL" &&
      l.status === "APPROVED" &&
      l.startDate.getFullYear() === now.getFullYear()
    ) {
      usedAnnualByUser[l.userId] = (usedAnnualByUser[l.userId] || 0) + Number(l.daysCount);
    }
  }

  const advisorMetrics: HrAdvisorMetric[] = staffUsers.map((u) => {
    const leadsCount = u._count.leadsAsAdvisor;
    const studentsCount = u._count.studentsAsAdvisor;
    const target = u.advisorProfile?.monthlyTargetRegistrations || 10;
    const entitlement = calcAnnualLeaveEntitlement(
      u.advisorProfile?.hireDate || null,
      u.createdAt,
    );
    const usedAnnual = usedAnnualByUser[u.id] || 0;
    const openTasks = u.assignedTasks.filter((t) => t.status !== "DONE").length;
    const doneTasks = u.assignedTasks.filter((t) => t.status === "DONE").length;

    return {
      userId: u.id,
      fullName: u.fullName,
      role: u.role,
      department: u.advisorProfile?.department || "Genel",
      leadsCount,
      callLogsCount: u._count.leadCallLogs,
      studentsCount,
      monthlyTarget: target,
      conversionRate:
        leadsCount > 0 ? Math.round((studentsCount / leadsCount) * 100) : 0,
      openTasks,
      doneTasks,
      monthlyHours: Math.round((hoursByUser[u.id] || 0) * 10) / 10,
      annualEntitlement: entitlement,
      annualUsed: usedAnnual,
      annualRemaining: Math.max(0, entitlement - usedAnnual),
    };
  });

  const serializedActiveShifts: HrActiveShiftRow[] = activeShifts.map((s) => ({
    id: s.id,
    userId: s.userId,
    fullName: s.user.fullName,
    workMode: s.workMode,
    startedAt: s.startedAt.toISOString(),
    breakMinutes: s.breakMinutes,
    onBreak: Boolean(s.breakStartedAt),
    startIp: s.startIp,
  }));

  const serializedLeaves: HrLeaveRow[] = leaveRequests.map((l) => ({
    id: l.id,
    userId: l.userId,
    employeeName: l.user.fullName,
    type: l.type,
    startDate: l.startDate.toISOString().slice(0, 10),
    endDate: l.endDate.toISOString().slice(0, 10),
    daysCount: Number(l.daysCount),
    status: l.status,
    reason: l.reason,
    reviewerName: l.reviewer?.fullName || null,
  }));

  const bottlenecks: HrBottleneckItem[] = [
    ...overdueLeads.map((l) => ({
      id: `lead-${l.id}`,
      category: "Geciken Lead Takibi",
      title: l.fullName,
      subtitle: `${l.advisor?.fullName || "Atanmadı"} · Takip: ${l.followUpAt?.toLocaleDateString("tr-TR")}`,
      href: "/leads?tab=overdue",
      severity: "HIGH" as const,
    })),
    ...staleApps.map((a) => ({
      id: `app-${a.id}`,
      category: "7+ Gün Hareketsiz Başvuru",
      title: `${a.student.user.fullName} — ${a.institutionName}`,
      subtitle: `${a.student.advisor?.fullName || "Danışman yok"} · Son güncelleme: ${a.lastUpdatedAt.toLocaleDateString("tr-TR")}`,
      href: `/academy/v2?studentId=${a.studentId}`,
      severity: "MEDIUM" as const,
    })),
    ...staleDocs.map((d) => ({
      id: `doc-${d.id}`,
      category: "7+ Gün Onay Bekleyen Belge",
      title: `${d.student.user.fullName} — ${d.fileName}`,
      subtitle: `${d.student.advisor?.fullName || "Danışman yok"} · Yüklenme: ${d.createdAt.toLocaleDateString("tr-TR")}`,
      href: `/students/${d.studentId}`,
      severity: "MEDIUM" as const,
    })),
  ];

  const myBalance = advisorMetrics.find((m) => m.userId === staff.id) || {
    annualEntitlement: 14,
    annualUsed: 0,
    annualRemaining: 14,
  };

  return (
    <HrWorkspaceClient
      currentUserId={staff.id}
      isAdmin={staff.role === "ADMIN"}
      myOpenShift={
        myOpenShift
          ? {
              id: myOpenShift.id,
              workMode: myOpenShift.workMode,
              startedAt: myOpenShift.startedAt.toISOString(),
              breakMinutes: myOpenShift.breakMinutes,
              onBreak: Boolean(myOpenShift.breakStartedAt),
            }
          : null
      }
      myAnnualBalance={{
        entitlement: myBalance.annualEntitlement,
        used: myBalance.annualUsed,
        remaining: myBalance.annualRemaining,
      }}
      activeShifts={serializedActiveShifts}
      advisorMetrics={advisorMetrics}
      leaves={serializedLeaves}
      bottlenecks={bottlenecks}
    />
  );
}
