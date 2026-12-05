// app/(crm)/layout.tsx
// CRM shell layout — wraps all staff/advisor/accounting pages.
import { headers } from "next/headers";
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { isWatOnlyMode } from "@/lib/config/features";
import { autoCloseStaleShifts } from "@/actions/crm/hr";
import { getClientIpFromHeaders } from "@/lib/security/clientIp";
import {
  getShiftIpPolicy,
  evaluateShiftIpAccess,
} from "@/lib/security/shiftIpPolicy";
import Sidebar from "@/components/crm/navigation/Sidebar";
import Header, { type HeaderNotificationItem } from "@/components/crm/navigation/Header";
import type { HeaderShiftContext } from "@/components/crm/navigation/ShiftHeaderWidget";
import { ShiftReminderBar } from "@/components/crm/navigation/ShiftReminderBar";
import type { StagedApprovalItem } from "@/components/crm/approvals/PendingApprovalsDrawer";

export default async function CRMLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireStaff();

  const isAdvisor = user.role === "ADVISOR";
  const approvalWhere = {
    status: "PENDING" as const,
    ...(isAdvisor ? { student: { advisorId: user.id } } : {}),
  };

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    pendingApprovalsCount,
    pendingApprovalsRaw,
    notificationsRaw,
    openShiftInitial,
    todayShiftCount,
    shiftIpPolicy,
  ] = await Promise.all([
    prisma.pendingApproval.count({
      where: approvalWhere,
    }),
    prisma.pendingApproval.findMany({
      where: approvalWhere,
      include: {
        student: {
          include: {
            user: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.workShift.findFirst({
      where: { userId: user.id, endedAt: null },
      orderBy: { startedAt: "desc" },
    }),
    prisma.workShift.count({
      where: { userId: user.id, startedAt: { gte: startOfToday } },
    }),
    getShiftIpPolicy(),
  ]);

  let openShiftRaw = openShiftInitial;
  if (openShiftRaw && openShiftRaw.startedAt < startOfToday) {
    await autoCloseStaleShifts();
    openShiftRaw = null;
  }

  const clientIp = getClientIpFromHeaders(headers());
  const officeAccess = evaluateShiftIpAccess({
    policy: shiftIpPolicy,
    clientIp,
    role: user.role,
    workMode: "OFFICE",
    action: "START",
  });

  const shiftContext: HeaderShiftContext = {
    openShift: openShiftRaw
      ? {
          id: openShiftRaw.id,
          workMode: openShiftRaw.workMode,
          startedAt: openShiftRaw.startedAt.toISOString(),
          breakMinutes: openShiftRaw.breakMinutes,
          breakStartedAt: openShiftRaw.breakStartedAt
            ? openShiftRaw.breakStartedAt.toISOString()
            : null,
          onBreak: Boolean(openShiftRaw.breakStartedAt),
        }
      : null,
    hasShiftToday: todayShiftCount > 0,
    ipRestrictionEnabled: shiftIpPolicy.enabled,
    ipAllowedForOfficeStart: officeAccess.allowed,
    allowRemoteWithoutIp: shiftIpPolicy.allowRemoteWithoutIp,
    clientIp,
    isAdmin: user.role === "ADMIN",
  };

  const pendingApprovals: StagedApprovalItem[] = pendingApprovalsRaw.map((a) => ({
    id: a.id,
    studentId: a.studentId,
    studentName: a.student?.user?.fullName || "Öğrenci",
    studentEmail: a.student?.user?.email || "",
    program: a.student?.program || "WORK_AND_TRAVEL",
    entityType: a.entityType,
    entityId: a.entityId,
    oldData: a.oldData as Record<string, unknown> | null,
    newData: a.newData as Record<string, unknown>,
    createdAt: a.createdAt,
  }));

  const notifications: HeaderNotificationItem[] = notificationsRaw.map((n) => ({
    id: n.id,
    type: n.type,
    title: n.title,
    message: n.message,
    href: n.linkUrl,
    isRead: n.isRead,
    createdAt: n.createdAt,
  }));

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 print:h-auto print:overflow-visible print:bg-white">
      <Sidebar
        userRole={user.role}
        allowedPrograms={user.advisorProfile?.allowedPrograms}
        canManageAccounting={user.advisorProfile?.canManageAccounting}
        pendingApprovalsCount={pendingApprovalsCount}
        watOnlyMode={isWatOnlyMode()}
      />

      <div className="flex flex-1 min-w-0 flex-col overflow-hidden print:overflow-visible">
        <Header
          user={user}
          pendingApprovals={pendingApprovals}
          notifications={notifications}
          shiftContext={shiftContext}
        />
        <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden px-4 sm:px-6 py-6 print:p-0 print:overflow-visible">
          <ShiftReminderBar shiftContext={shiftContext} />
          {children}
        </main>
      </div>
    </div>
  );
}
