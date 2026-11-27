// app/(crm)/language/workspace/page.tsx
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/auth/session";
import {
  LanguageWorkspaceClient,
  type LanguageStudentRow,
  type LanguagePartnerSchoolItem,
} from "@/components/crm/language/LanguageWorkspaceClient";

export const dynamic = "force-dynamic";

export default async function LanguageWorkspacePage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  await requireStaff();
  const params = searchParams ? await searchParams : {};

  const [students, partnerSchools, tasks, recentActivities] = await Promise.all([
    prisma.student.findMany({
      where: { program: "LANGUAGE_SCHOOL", isActive: true },
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { fullName: true, email: true, phone: true } },
        advisor: { select: { fullName: true } },
        languageDetail: true,
        payments: {
          orderBy: { createdAt: "desc" },
          include: { installments: true },
        },
      },
    }),
    prisma.partnerSchool.findMany({
      where: { programType: "LANGUAGE_SCHOOL", isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.task.findMany({
      where: { program: "LANGUAGE_SCHOOL" },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
      take: 30,
      include: {
        student: { include: { user: { select: { fullName: true } } } },
        assignedTo: { select: { fullName: true } },
      },
    }),
    prisma.activityLog.findMany({
      where: { student: { program: "LANGUAGE_SCHOOL" } },
      orderBy: { createdAt: "desc" },
      take: 15,
      include: {
        student: { include: { user: { select: { fullName: true } } } },
      },
    }),
  ]);

  const serializedStudents: LanguageStudentRow[] = students.map((s) => {
    const ld = s.languageDetail;
    const paidByCurrency: Record<string, number> = {};
    for (const p of s.payments) {
      const paid = p.installments
        .filter((i) => i.isPaid)
        .reduce((acc, i) => acc + Number(i.paidAmount ?? i.amount), 0);
      if (paid > 0) {
        paidByCurrency[p.currency] = (paidByCurrency[p.currency] || 0) + paid;
      }
    }

    return {
      id: s.id,
      fullName: s.user.fullName,
      email: s.user.email,
      phone: s.user.phone,
      advisorName: s.advisor?.fullName || "Atanmadı",
      partnerSchoolId: ld?.partnerSchoolId || null,
      schoolName: ld?.schoolName || null,
      targetCountry: ld?.targetCountry || null,
      targetCity: ld?.targetCity || null,
      courseType: ld?.courseType || null,
      weeksDuration: ld?.weeksDuration ?? null,
      startDate: ld?.startDate ? ld.startDate.toISOString().slice(0, 10) : null,
      endDate: ld?.endDate ? ld.endDate.toISOString().slice(0, 10) : null,
      accommodationType: ld?.accommodationType || null,
      accommodationProvider: ld?.accommodationProvider || null,
      accommodationCheckIn: ld?.accommodationCheckIn
        ? ld.accommodationCheckIn.toISOString().slice(0, 10)
        : null,
      accommodationCheckOut: ld?.accommodationCheckOut
        ? ld.accommodationCheckOut.toISOString().slice(0, 10)
        : null,
      stage: ld?.stage || "ENROLLED",
      visaStatus: ld?.visaStatus || "NOT_STARTED",
      preRegFee: ld?.preRegFee ? Number(ld.preRegFee) : null,
      schoolFee: ld?.schoolFee ? Number(ld.schoolFee) : null,
      accommodationFee: ld?.accommodationFee ? Number(ld.accommodationFee) : null,
      feeCurrency: ld?.feeCurrency || "GBP",
      commissionModel: (ld?.commissionModel as "GROSS_NET" | "COMMISSION_INVOICE") || "GROSS_NET",
      grossInvoiceAmount: ld?.grossInvoiceAmount ? Number(ld.grossInvoiceAmount) : null,
      netInvoiceAmount: ld?.netInvoiceAmount ? Number(ld.netInvoiceAmount) : null,
      grossInvoiceDone: Boolean(ld?.grossInvoiceDone),
      netInvoiceDone: Boolean(ld?.netInvoiceDone),
      letterOfAcceptanceDone: Boolean(ld?.letterOfAcceptanceDone),
      enrollmentFormSentAt: ld?.enrollmentFormSentAt
        ? ld.enrollmentFormSentAt.toISOString()
        : null,
      notes: ld?.notes || null,
      paidByCurrency,
    };
  });

  const serializedSchools: LanguagePartnerSchoolItem[] = partnerSchools.map((p) => ({
    id: p.id,
    name: p.name,
    country: p.country,
    city: p.city,
    commissionRate: p.commissionRate ? Number(p.commissionRate) : null,
    weeklyPrice: p.weeklyPrice ? Number(p.weeklyPrice) : null,
    currency: p.currency,
    programsOffered: p.programsOffered,
    invoiceInfo: p.invoiceInfo,
    contactEmail: p.contactEmail,
    website: p.website,
    notes: p.notes,
  }));

  const serializedTasks = tasks.map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
    priority: t.priority,
    dueDate: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : null,
    studentName: t.student?.user.fullName || null,
    assignedToName: t.assignedTo?.fullName || "Ekip",
  }));

  const serializedActivities = recentActivities.map((a) => ({
    id: a.id,
    title: a.title,
    description: a.description,
    actorName: a.actorName || "Sistem",
    studentName: a.student?.user.fullName || null,
    createdAt: a.createdAt.toISOString(),
  }));

  return (
    <LanguageWorkspaceClient
      students={serializedStudents}
      partnerSchools={serializedSchools}
      tasks={serializedTasks}
      recentActivities={serializedActivities}
      initialTab={params.tab}
    />
  );
}
