// app/(crm)/profile/page.tsx
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { autoCloseStaleShifts } from "@/actions/crm/hr";
import { ProfileView } from "@/components/crm/profile/ProfileView";
import { MyHrSection, type MyLeaveItem } from "@/components/crm/profile/MyHrSection";

export const dynamic = "force-dynamic";

function calcAnnualLeaveEntitlement(hireDate: Date | null, createdAt: Date): number {
  const ref = hireDate || createdAt;
  const years = (Date.now() - ref.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
  if (years >= 15) return 26;
  if (years >= 5) return 20;
  return 14;
}

export default async function StaffProfilePage() {
  const user = await requireStaff();
  await autoCloseStaleShifts();

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [dbUser, studentsCount, leadsCount, myOpenShift, monthShifts, myLeavesRaw] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: user.id },
        include: {
          advisorProfile: true,
        },
      }),
      prisma.student.count({
        where: { advisorId: user.id },
      }),
      prisma.lead.count({
        where: { advisorId: user.id },
      }),
      prisma.workShift.findFirst({
        where: { userId: user.id, endedAt: null },
      }),
      prisma.workShift.findMany({
        where: { userId: user.id, startedAt: { gte: startOfMonth } },
        select: {
          startedAt: true,
          endedAt: true,
          breakMinutes: true,
        },
      }),
      prisma.leaveRequest.findMany({
        where: { userId: user.id },
        orderBy: { startDate: "desc" },
        take: 30,
        include: {
          reviewer: { select: { fullName: true } },
        },
      }),
    ]);

  if (!dbUser) {
    return null;
  }

  let totalMinutes = 0;
  for (const s of monthShifts) {
    const end = s.endedAt || now;
    totalMinutes += Math.max(
      0,
      (end.getTime() - s.startedAt.getTime()) / 60000 - s.breakMinutes,
    );
  }
  const monthlyHours = Math.round((totalMinutes / 60) * 10) / 10;

  const annualEntitlement = calcAnnualLeaveEntitlement(
    dbUser.advisorProfile?.hireDate || null,
    dbUser.createdAt,
  );
  const annualUsed = myLeavesRaw
    .filter(
      (l) =>
        l.type === "ANNUAL" &&
        l.status === "APPROVED" &&
        l.startDate.getFullYear() === now.getFullYear(),
    )
    .reduce((acc, l) => acc + Number(l.daysCount), 0);

  const myLeaves: MyLeaveItem[] = myLeavesRaw.map((l) => ({
    id: l.id,
    type: l.type,
    startDate: l.startDate.toISOString(),
    endDate: l.endDate.toISOString(),
    daysCount: Number(l.daysCount),
    status: l.status,
    reason: l.reason,
    reviewerName: l.reviewer?.fullName || null,
  }));

  const userData = {
    id: dbUser.id,
    email: dbUser.email,
    fullName: dbUser.fullName,
    phone: dbUser.phone,
    role: dbUser.role,
    createdAt: dbUser.createdAt,
    department: dbUser.advisorProfile?.department || null,
    studentsCount,
    leadsCount,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Profilim &amp; Hesap Güvenliği</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Kişisel bilgilerinizi güncelleyin, şifrenizi yönetin ve mesai / izin işlemlerinizi gerçekleştirin.
        </p>
      </div>

      <ProfileView user={userData} />

      <MyHrSection
        myOpenShift={
          myOpenShift
            ? {
                id: myOpenShift.id,
                workMode: myOpenShift.workMode,
                startedAt: myOpenShift.startedAt.toISOString(),
                breakMinutes: myOpenShift.breakMinutes,
                onBreak: !!myOpenShift.breakStartedAt,
              }
            : null
        }
        monthlyHours={monthlyHours}
        annualBalance={{
          entitlement: annualEntitlement,
          used: annualUsed,
          remaining: Math.max(0, annualEntitlement - annualUsed),
        }}
        myLeaves={myLeaves}
      />
    </div>
  );
}
