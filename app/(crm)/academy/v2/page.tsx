// app/(crm)/academy/v2/page.tsx
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/auth/session";
import { AcademyV2Client, type AcademyV2Student, type AcademyProviderItem, type AcademyCommissionRuleItem } from "@/components/crm/academy/AcademyV2Client";

export const dynamic = "force-dynamic";

export default async function AcademyV2Page({
  searchParams,
}: {
  searchParams?: Promise<{ studentId?: string; tab?: string }>;
}) {
  const staff = await requireStaff();
  const params = searchParams ? await searchParams : {};

  const [students, providers, commissionRules, staffMembers] = await Promise.all([
    prisma.student.findMany({
      where: { program: "ACADEMY", isActive: true },
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        advisor: { select: { id: true, fullName: true } },
        academyDetail: {
          select: {
            targetCountry: true,
            academicLevel: true,
            ieltsOverall: true,
            toeflTotal: true,
            universityGpa: true,
            highSchoolGpa: true,
          },
        },
        academicApplications: {
          orderBy: { lastUpdatedAt: "desc" },
          include: {
            provider: { select: { id: true, name: true, type: true } },
            tasks: {
              orderBy: { createdAt: "desc" },
              include: { assignedTo: { select: { fullName: true } } },
            },
            providerDiscussions: {
              orderBy: { createdAt: "desc" },
              include: { createdBy: { select: { fullName: true } } },
            },
            documents: {
              select: { id: true, type: true, fileName: true, verificationStatus: true, createdAt: true },
            },
          },
        },
        tasks: {
          orderBy: { createdAt: "desc" },
          include: { assignedTo: { select: { fullName: true } } },
        },
        documents: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            applicationId: true,
            type: true,
            fileName: true,
            fileUrl: true,
            verificationStatus: true,
            createdAt: true,
          },
        },
        payments: {
          orderBy: { createdAt: "desc" },
          include: { installments: { orderBy: { sequence: "asc" } } },
        },
        advisorNotes: {
          orderBy: { createdAt: "desc" },
          take: 25,
          include: { author: { select: { fullName: true } } },
        },
        activityLogs: {
          orderBy: { createdAt: "desc" },
          take: 30,
        },
      },
    }),
    prisma.serviceProvider.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      include: {
        _count: { select: { applications: true, discussions: true, commissionRules: true } },
      },
    }),
    prisma.commissionRule.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      include: {
        provider: { select: { id: true, name: true } },
        partnerSchool: { select: { id: true, name: true } },
      },
    }),
    prisma.user.findMany({
      where: { role: { in: ["ADMIN", "ADVISOR", "ACCOUNTING"] }, isActive: true },
      select: { id: true, fullName: true },
      orderBy: { fullName: "asc" },
    }),
  ]);

  const serializedStudents: AcademyV2Student[] = students.map((s) => ({
    id: s.id,
    fullName: s.user.fullName,
    email: s.user.email,
    phone: s.user.phone,
    advisorId: s.advisorId,
    advisorName: s.advisor?.fullName || "Atanmadı",
    targetCountry: s.academyDetail?.targetCountry || null,
    academicLevel: s.academyDetail?.academicLevel || null,
    ieltsOverall: s.academyDetail?.ieltsOverall ? Number(s.academyDetail.ieltsOverall) : null,
    toeflTotal: s.academyDetail?.toeflTotal ?? null,
    gpa: s.academyDetail?.universityGpa
      ? Number(s.academyDetail.universityGpa)
      : s.academyDetail?.highSchoolGpa
        ? Number(s.academyDetail.highSchoolGpa)
        : null,
    updatedAt: s.updatedAt.toISOString(),
    applications: s.academicApplications.map((a) => ({
      id: a.id,
      appCode: a.appCode,
      institutionName: a.institutionName,
      country: a.country,
      courseName: a.courseName,
      degree: a.degree,
      intake: a.intake,
      status: a.status,
      channelLocked: a.channelLocked,
      providerId: a.providerId,
      providerName: a.provider?.name || "Doğrudan / Üniversite",
      commissionExpected: a.commissionExpected ? Number(a.commissionExpected) : null,
      commissionCurrency: a.commissionCurrency,
      commissionStatus: a.commissionStatus || "EXPECTED",
      lastUpdatedAt: a.lastUpdatedAt.toISOString(),
      submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
      applicationDeadline: a.applicationDeadline ? a.applicationDeadline.toISOString() : null,
      tasks: a.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        priority: t.priority,
        status: t.status,
        dueDate: t.dueDate ? t.dueDate.toISOString() : null,
        assignedToName: t.assignedTo?.fullName || "Ekip",
        applicationId: t.applicationId,
      })),
      discussions: a.providerDiscussions.map((d) => ({
        id: d.id,
        applicationId: d.applicationId,
        providerId: d.providerId,
        providerName: d.providerName,
        contactPerson: d.contactPerson,
        summary: d.summary,
        status: d.status,
        followUpDate: d.followUpDate ? d.followUpDate.toISOString() : null,
        createdByName: d.createdBy?.fullName || "Ekip",
        createdAt: d.createdAt.toISOString(),
      })),
      pendingDocCount: a.documents.filter((doc) => doc.verificationStatus !== "APPROVED").length,
    })),
    tasks: s.tasks.map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      status: t.status,
      dueDate: t.dueDate ? t.dueDate.toISOString() : null,
      assignedToName: t.assignedTo?.fullName || "Ekip",
      applicationId: t.applicationId,
    })),
    documents: s.documents.map((doc) => ({
      id: doc.id,
      applicationId: doc.applicationId,
      type: doc.type,
      fileName: doc.fileName,
      fileUrl: doc.fileUrl,
      verificationStatus: doc.verificationStatus,
      createdAt: doc.createdAt.toISOString(),
    })),
    payments: s.payments.map((p) => {
      const paidAmount = p.installments
        .filter((i) => i.isPaid)
        .reduce((sum, i) => sum + Number(i.paidAmount ?? i.amount), 0);
      return {
        id: p.id,
        description: p.description,
        totalAmount: Number(p.totalAmount),
        paidAmount,
        currency: p.currency,
        status: p.status,
        dueDate: p.dueDate ? p.dueDate.toISOString() : null,
      };
    }),
    notes: s.advisorNotes.map((n) => ({
      id: n.id,
      note: n.note,
      authorName: n.author.fullName,
      createdAt: n.createdAt.toISOString(),
    })),
    activityLogs: s.activityLogs.map((l) => ({
      id: l.id,
      title: l.title,
      description: l.description,
      actorName: l.actorName || "Sistem",
      createdAt: l.createdAt.toISOString(),
    })),
  }));

  const serializedProviders: AcademyProviderItem[] = providers.map((p) => ({
    id: p.id,
    name: p.name,
    type: p.type,
    contactName: p.contactName,
    contactEmail: p.contactEmail,
    portalUrl: p.portalUrl,
    notes: p.notes,
    applicationCount: p._count.applications,
    discussionCount: p._count.discussions,
    ruleCount: p._count.commissionRules,
  }));

  const serializedRules: AcademyCommissionRuleItem[] = commissionRules.map((r) => ({
    id: r.id,
    providerId: r.providerId,
    providerName: r.provider?.name || r.partnerSchool?.name || "Genel",
    degree: r.degree,
    intake: r.intake,
    ratePercent: r.ratePercent ? Number(r.ratePercent) : null,
    fixedAmount: r.fixedAmount ? Number(r.fixedAmount) : null,
    currency: r.currency,
    notes: r.notes,
  }));

  const canSeeFinance =
    staff.role === "ADMIN" ||
    staff.role === "ACCOUNTING" ||
    Boolean(staff.customRole?.permissions?.canManageAccounting);

  return (
    <AcademyV2Client
      students={serializedStudents}
      providers={serializedProviders}
      commissionRules={serializedRules}
      staffMembers={staffMembers}
      canSeeFinance={canSeeFinance}
      initialStudentId={params.studentId}
      initialTab={params.tab}
    />
  );
}
