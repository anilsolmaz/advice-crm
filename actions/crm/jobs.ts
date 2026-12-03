// actions/crm/jobs.ts
"use server";

import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireStaff, isAdvisorOrAdmin } from "@/lib/auth/session";

export type JobActionResult =
  | { success: true; id?: string; shareToken?: string; shareUrl?: string }
  | { success: false; error: string };

// ── 1. Create WAT Job (All 22 Fields from Section 4) ──────────────────────────

export interface WatJobInput {
  sponsor: string;
  program?: string;
  jobCategory: string;
  jobTitle: string;
  placementType?: string;
  location: string;
  state?: string;
  arrivalAirport?: string;
  hourlyWage: number | string;
  avgWorkingHours?: number | string;
  accommodationCost?: number | string | null;
  accommodationDeposit?: number | string | null;
  food?: string;
  transportation?: string;
  workApparel?: string;
  position?: string;
  genderPreference?: string;
  jobStartDate: string;
  jobEndDate: string;
  earlyLeaveInfo?: string;
  numPlacements?: number | string;
  bonus?: string;
  additionalInfo?: string;
  imageUrls?: string[];
}

export async function createWatJob(input: WatJobInput): Promise<JobActionResult> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "İş havuzu işlemleri için danışman veya yönetici yetkisi gereklidir." };
  }

  if (!input.sponsor || !input.jobCategory || !input.jobTitle || !input.location) {
    return {
      success: false,
      error: "Sponsor, İş Kategorisi, İş Başlığı ve Lokasyon alanları zorunludur.",
    };
  }

  const job = await prisma.watJob.create({
    data: {
      sponsor: input.sponsor,
      program: input.program || "Work and Travel",
      jobCategory: input.jobCategory,
      jobTitle: input.jobTitle,
      placementType: input.placementType || "Full Placement",
      location: input.location,
      state: input.state || null,
      arrivalAirport: input.arrivalAirport || null,
      hourlyWage: Number(input.hourlyWage) || 15,
      avgWorkingHours: Number(input.avgWorkingHours) || 35,
      accommodationCost:
        input.accommodationCost !== undefined && input.accommodationCost !== "" && input.accommodationCost !== null
          ? Number(input.accommodationCost)
          : null,
      accommodationDeposit:
        input.accommodationDeposit !== undefined && input.accommodationDeposit !== "" && input.accommodationDeposit !== null
          ? Number(input.accommodationDeposit)
          : null,
      food: input.food || null,
      transportation: input.transportation || null,
      workApparel: input.workApparel || null,
      position: input.position || input.jobTitle,
      genderPreference: input.genderPreference || "Males and Females",
      jobStartDate: new Date(input.jobStartDate || "2026-06-15"),
      jobEndDate: new Date(input.jobEndDate || "2026-09-15"),
      earlyLeaveInfo: input.earlyLeaveInfo || null,
      numPlacements: Number(input.numPlacements) || 1,
      bonus: input.bonus || null,
      additionalInfo: input.additionalInfo || null,
      imageUrls: (input.imageUrls || []).filter((u) => !!u && u.trim().length > 0).slice(0, 3),
      isActive: true,
    },
  });

  revalidatePath("/wat/catalog");
  return { success: true, id: job.id };
}

// ── 2. Update WAT Job ─────────────────────────────────────────────────────────

export async function updateWatJob(
  jobId: string,
  input: Partial<WatJobInput> & { isActive?: boolean },
): Promise<JobActionResult> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "İş havuzu işlemleri için danışman veya yönetici yetkisi gereklidir." };
  }

  await prisma.watJob.update({
    where: { id: jobId },
    data: {
      ...(input.sponsor !== undefined ? { sponsor: input.sponsor } : {}),
      ...(input.program !== undefined ? { program: input.program } : {}),
      ...(input.jobCategory !== undefined ? { jobCategory: input.jobCategory } : {}),
      ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle } : {}),
      ...(input.placementType !== undefined ? { placementType: input.placementType } : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.state !== undefined ? { state: input.state || null } : {}),
      ...(input.arrivalAirport !== undefined ? { arrivalAirport: input.arrivalAirport || null } : {}),
      ...(input.hourlyWage !== undefined ? { hourlyWage: Number(input.hourlyWage) } : {}),
      ...(input.avgWorkingHours !== undefined ? { avgWorkingHours: Number(input.avgWorkingHours) } : {}),
      ...(input.accommodationCost !== undefined
        ? {
            accommodationCost:
              input.accommodationCost !== "" && input.accommodationCost !== null
                ? Number(input.accommodationCost)
                : null,
          }
        : {}),
      ...(input.accommodationDeposit !== undefined
        ? {
            accommodationDeposit:
              input.accommodationDeposit !== "" && input.accommodationDeposit !== null
                ? Number(input.accommodationDeposit)
                : null,
          }
        : {}),
      ...(input.food !== undefined ? { food: input.food || null } : {}),
      ...(input.transportation !== undefined ? { transportation: input.transportation || null } : {}),
      ...(input.workApparel !== undefined ? { workApparel: input.workApparel || null } : {}),
      ...(input.position !== undefined ? { position: input.position || null } : {}),
      ...(input.genderPreference !== undefined ? { genderPreference: input.genderPreference } : {}),
      ...(input.jobStartDate ? { jobStartDate: new Date(input.jobStartDate) } : {}),
      ...(input.jobEndDate ? { jobEndDate: new Date(input.jobEndDate) } : {}),
      ...(input.earlyLeaveInfo !== undefined ? { earlyLeaveInfo: input.earlyLeaveInfo || null } : {}),
      ...(input.numPlacements !== undefined ? { numPlacements: Number(input.numPlacements) } : {}),
      ...(input.bonus !== undefined ? { bonus: input.bonus || null } : {}),
      ...(input.additionalInfo !== undefined ? { additionalInfo: input.additionalInfo || null } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });

  revalidatePath("/wat/catalog");
  return { success: true, id: jobId };
}

// ── 3. Delete WAT Job ─────────────────────────────────────────────────────────

export async function deleteWatJob(jobId: string): Promise<JobActionResult> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "İş ilanı silme yetkiniz yok." };
  }

  await prisma.watJob.delete({ where: { id: jobId } });
  revalidatePath("/wat/catalog");
  return { success: true };
}

// ── 4. Create Student-Specific Job Link (Section 4 [P1]) ─────────────────────

export async function createStudentJobLink(
  jobId: string,
  studentId: string,
): Promise<JobActionResult> {
  const advisor = await requireStaff();
  if (!isAdvisorOrAdmin(advisor)) {
    return { success: false, error: "İş teklifi gönderme yetkiniz yok." };
  }

  const [job, student] = await Promise.all([
    prisma.watJob.findUnique({ where: { id: jobId } }),
    prisma.student.findUnique({
      where: { id: studentId },
      include: { user: true },
    }),
  ]);

  if (!job) return { success: false, error: "İş ilanı bulunamadı." };
  if (!student) return { success: false, error: "Öğrenci bulunamadı." };

  const shareToken = crypto.randomBytes(16).toString("hex");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 14);

  await prisma.$transaction([
    prisma.watJobAssignment.create({
      data: {
        jobId,
        studentId,
        assignedById: advisor.id,
        shareToken,
        status: "SENT",
        expiresAt,
      },
    }),
    prisma.notification.create({
      data: {
        userId: student.userId,
        type: "JOB_RESPONSE",
        title: "Yeni WAT İş Teklifi Atandı!",
        message: `${job.sponsor} · ${job.jobTitle} (${job.location}) iş teklifini inceleyip onaylayabilirsiniz.`,
        linkUrl: `/job-offer/${shareToken}`,
      },
    }),
    prisma.activityLog.create({
      data: {
        studentId,
        actorId: advisor.id,
        actorName: advisor.fullName,
        actorRole: advisor.role,
        actionType: "JOB_OFFER_SENT",
        title: `İş Teklifi Atandı: ${job.jobTitle} (${job.location})`,
        description: `Sponsor: ${job.sponsor} · Saatlik Ücret: $${Number(job.hourlyWage)}/saat · Pozisyon: ${job.position || job.jobCategory}`,
        metadata: { jobId: job.id, shareToken },
      },
    }),
  ]);

  revalidatePath("/wat/catalog");
  revalidatePath(`/students/${studentId}`);
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  return {
    success: true,
    shareToken,
    shareUrl: `/job-offer/${shareToken}`,
  };
}

// ── 5. Student Responds to Job Link (Accept / Decline) ───────────────────────

export async function respondToJobOffer(
  shareToken: string,
  decision: "ACCEPTED" | "DECLINED",
  studentNote?: string,
): Promise<JobActionResult> {
  const assignment = await prisma.watJobAssignment.findUnique({
    where: { shareToken },
    include: {
      job: true,
      student: { include: { user: true } },
    },
  });

  if (!assignment) {
    return { success: false, error: "Geçersiz veya süresi dolmuş iş bağlantısı." };
  }

  if (assignment.expiresAt && assignment.expiresAt < new Date()) {
    return {
      success: false,
      error: "Bu iş teklifi bağlantısının süresi dolmuştur. Lütfen danışmanınızdan yeni bağlantı isteyin.",
    };
  }

  if (assignment.status === decision) {
    return { success: true };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const updatedAssign = await tx.watJobAssignment.updateMany({
        where: {
          id: assignment.id,
          status: assignment.status,
        },
        data: {
          status: decision,
          studentNote: studentNote || null,
          respondedAt: new Date(),
        },
      });

      if (updatedAssign.count === 0) {
        throw new Error("Bu iş teklifi yanıtı zaten güncellendi.");
      }

      if (decision === "ACCEPTED") {
        const updatedJob = await tx.watJob.updateMany({
          where: {
            id: assignment.jobId,
            filledPlacements: { lt: assignment.job.numPlacements },
          },
          data: { filledPlacements: { increment: 1 } },
        });
        if (updatedJob.count === 0) {
          throw new Error(
            "Bu iş ilanının kontenjanı dolmuştur. Lütfen danışmanınızla iletişime geçin.",
          );
        }

        await tx.watDetail.upsert({
          where: { studentId: assignment.studentId },
          create: {
            studentId: assignment.studentId,
            sponsorName: assignment.job.sponsor,
            jobTitle: assignment.job.position || assignment.job.jobTitle,
            employerName: assignment.job.jobTitle,
            employerState: assignment.job.state || assignment.job.location,
            jobStartDate: assignment.job.jobStartDate,
            jobEndDate: assignment.job.jobEndDate,
            currentStage: "JOB_PLACEMENT",
          },
          update: {
            sponsorName: assignment.job.sponsor,
            jobTitle: assignment.job.position || assignment.job.jobTitle,
            employerName: assignment.job.jobTitle,
            employerState: assignment.job.state || assignment.job.location,
            jobStartDate: assignment.job.jobStartDate,
            jobEndDate: assignment.job.jobEndDate,
            currentStage: "JOB_PLACEMENT",
          },
        });
      } else if (decision === "DECLINED") {
        if (assignment.status === "ACCEPTED") {
          await tx.watJob.updateMany({
            where: {
              id: assignment.jobId,
              filledPlacements: { gt: 0 },
            },
            data: { filledPlacements: { decrement: 1 } },
          });
        }

        const otherAccepted = await tx.watJobAssignment.findFirst({
          where: {
            studentId: assignment.studentId,
            id: { not: assignment.id },
            status: "ACCEPTED",
          },
        });
        if (!otherAccepted) {
          await tx.watDetail.updateMany({
            where: { studentId: assignment.studentId },
            data: {
              employerName: null,
              jobTitle: null,
              employerState: null,
              currentStage: "JOB_SELECTION",
            },
          });
        }
      }

      await tx.activityLog.create({
        data: {
          studentId: assignment.studentId,
          actorId: assignment.student.userId,
          actorName: assignment.student.user.fullName,
          actorRole: "STUDENT",
          actionType: decision === "ACCEPTED" ? "JOB_OFFER_ACCEPTED" : "JOB_OFFER_DECLINED",
          title:
            decision === "ACCEPTED"
              ? `İş Teklifi Kabul Edildi: ${assignment.job.jobTitle}`
              : `İş Teklifi Reddedildi: ${assignment.job.jobTitle}`,
          description: studentNote
            ? `Öğrenci Notu: "${studentNote}" (${assignment.job.location} · $${Number(assignment.job.hourlyWage)}/saat)`
            : `${assignment.job.sponsor} · ${assignment.job.location} ($${Number(assignment.job.hourlyWage)}/saat)`,
          metadata: { jobId: assignment.jobId, assignmentId: assignment.id, decision, studentNote },
        },
      });

      await tx.notification.create({
        data: {
          userId: assignment.assignedById,
          type: "JOB_RESPONSE",
          title:
            decision === "ACCEPTED"
              ? `✅ ${assignment.student.user.fullName} İş Teklifini Onayladı!`
              : `❌ ${assignment.student.user.fullName} İş Teklifini Reddetti`,
          message: `${assignment.job.jobTitle} (${assignment.job.location}) teklifi öğrenci tarafından ${
            decision === "ACCEPTED" ? "kabul edildi" : `reddedildi${studentNote ? ` (Not: ${studentNote})` : ""}`
          }. Yeni iş teklifi atamak için öğrenci profiline gidin.`,
          linkUrl: `/students/${assignment.studentId}`,
        },
      });
    });
  } catch (err: any) {
    return { success: false, error: err?.message || "İş teklifi yanıtlanamadı." };
  }

  revalidatePath(`/job-offer/${shareToken}`);
  revalidatePath("/wat/catalog");
  revalidatePath(`/students/${assignment.studentId}`);
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  return { success: true };
}


// ── 6. Bulk Send Multiple Job Offers to a Student in One Click ───────────────

export async function createBulkStudentJobLinks(
  jobIds: string[],
  studentId: string,
): Promise<{ success: boolean; sentCount?: number; error?: string }> {
  const advisor = await requireStaff();
  if (!isAdvisorOrAdmin(advisor)) {
    return { success: false, error: "İş teklifi gönderme yetkiniz yok." };
  }
  const uniqueIds = Array.from(new Set(jobIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    return { success: false, error: "En az bir iş seçmelisiniz." };
  }

  const [jobs, student] = await Promise.all([
    prisma.watJob.findMany({ where: { id: { in: uniqueIds } } }),
    prisma.student.findUnique({ where: { id: studentId }, include: { user: true } }),
  ]);

  if (!student) return { success: false, error: "Öğrenci bulunamadı." };
  if (jobs.length === 0) return { success: false, error: "Seçili iş ilanları bulunamadı." };

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 14);

  await prisma.$transaction(
    jobs.flatMap((job) => {
      const shareToken = crypto.randomBytes(16).toString("hex");
      return [
        prisma.watJobAssignment.create({
          data: {
            jobId: job.id,
            studentId,
            assignedById: advisor.id,
            shareToken,
            status: "SENT",
            expiresAt,
          },
        }),
        prisma.notification.create({
          data: {
            userId: student.userId,
            type: "JOB_RESPONSE",
            title: "Yeni WAT İş Teklifi Atandı!",
            message: `${job.sponsor} · ${job.jobTitle} (${job.location}) iş teklifini inceleyip onaylayabilirsiniz.`,
            linkUrl: `/job-offer/${shareToken}`,
          },
        }),
      ];
    }),
  );

  await prisma.activityLog.create({
    data: {
      studentId,
      actorId: advisor.id,
      actorName: advisor.fullName,
      actorRole: advisor.role,
      actionType: "JOB_OFFER_SENT",
      title: `Toplu İş Teklifi Gönderildi (${jobs.length} İş)`,
      description: jobs.map((j) => `${j.jobTitle} (${j.location})`).join(" · "),
    },
  });

  revalidatePath("/wat/catalog");
  revalidatePath(`/students/${studentId}`);
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  return { success: true, sentCount: jobs.length };
}

// ── 7. Bulk Send One Job to Multiple Registered WAT Students ──────────────────

export async function bulkSendJobToStudents(
  jobId: string,
  studentIds: string[],
): Promise<{
  success: boolean;
  sentCount?: number;
  skippedCount?: number;
  error?: string;
}> {
  const advisor = await requireStaff();
  if (!isAdvisorOrAdmin(advisor)) {
    return { success: false, error: "Toplu iş teklifi gönderme yetkiniz yok." };
  }
  const uniqueStudentIds = Array.from(new Set(studentIds.filter(Boolean)));
  if (uniqueStudentIds.length === 0) {
    return { success: false, error: "En az bir öğrenci seçmelisiniz." };
  }

  const [job, students, existingAssignments] = await Promise.all([
    prisma.watJob.findUnique({ where: { id: jobId } }),
    prisma.student.findMany({
      where: { id: { in: uniqueStudentIds } },
      include: { user: true },
    }),
    prisma.watJobAssignment.findMany({
      where: {
        jobId,
        studentId: { in: uniqueStudentIds },
      },
      select: { studentId: true },
    }),
  ]);

  if (!job) return { success: false, error: "İş ilanı bulunamadı." };

  const alreadyAssignedSet = new Set(existingAssignments.map((a) => a.studentId));
  const targetStudents = students.filter((s) => !alreadyAssignedSet.has(s.id));
  const skippedCount = students.length - targetStudents.length;

  if (targetStudents.length === 0) {
    return {
      success: true,
      sentCount: 0,
      skippedCount,
    };
  }

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 14);

  await prisma.$transaction(
    targetStudents.flatMap((student) => {
      const shareToken = crypto.randomBytes(16).toString("hex");
      return [
        prisma.watJobAssignment.create({
          data: {
            jobId,
            studentId: student.id,
            assignedById: advisor.id,
            shareToken,
            status: "SENT",
            expiresAt,
          },
        }),
        prisma.notification.create({
          data: {
            userId: student.userId,
            type: "JOB_RESPONSE",
            title: "Yeni WAT İş Teklifi Atandı!",
            message: `${job.sponsor} · ${job.jobTitle} (${job.location}) iş teklifini inceleyip onaylayabilirsiniz.`,
            linkUrl: `/job-offer/${shareToken}`,
          },
        }),
        prisma.activityLog.create({
          data: {
            studentId: student.id,
            actorId: advisor.id,
            actorName: advisor.fullName,
            actorRole: advisor.role,
            actionType: "JOB_OFFER_SENT",
            title: `Toplu İş Teklifi İletildi: ${job.jobTitle} (${job.location})`,
            description: `Sponsor: ${job.sponsor} · Saatlik Ücret: $${Number(job.hourlyWage)}/saat`,
            metadata: { jobId: job.id, shareToken, bulk: true },
          },
        }),
      ];
    }),
  );

  revalidatePath("/wat/catalog");
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  for (const s of targetStudents) {
    revalidatePath(`/students/${s.id}`);
  }

  return {
    success: true,
    sentCount: targetStudents.length,
    skippedCount,
  };
}

// ── 8. Public Job Interest Form for Unregistered Candidates (/job-preview) ───

export async function submitPublicJobInterest(
  jobId: string,
  input: {
    fullName: string;
    email: string;
    phone: string;
    note?: string;
  },
): Promise<{ success: boolean; error?: string }> {
  const fullName = (input.fullName || "").trim();
  const email = (input.email || "").trim().toLowerCase();
  const phone = (input.phone || "").trim();
  const note = (input.note || "").trim();

  if (!fullName || !email || !phone) {
    return {
      success: false,
      error: "Ad Soyad, E-posta ve Telefon alanları zorunludur.",
    };
  }

  const job = await prisma.watJob.findUnique({ where: { id: jobId } });
  if (!job || !job.isActive) {
    return {
      success: false,
      error: "Bu iş ilanı artık aktif değil.",
    };
  }

  const interestSummary = `[İş Tanıtım Linki İlgi Başvurusu] İş: ${job.jobTitle} (${job.sponsor} · ${job.location})${
    note ? ` | Aday Notu: ${note}` : ""
  }`;

  const existingLead = await prisma.lead.findFirst({
    where: { email },
    orderBy: { createdAt: "desc" },
  });

  if (existingLead) {
    const mergedNotes = existingLead.notes
      ? `${existingLead.notes}\n${interestSummary}`
      : interestSummary;
    await prisma.lead.update({
      where: { id: existingLead.id },
      data: {
        phone: phone || existingLead.phone,
        status: existingLead.status === "REGISTERED" ? "REGISTERED" : "INTERESTED",
        notes: mergedNotes,
        sponsor: existingLead.sponsor || job.sponsor,
      },
    });
  } else {
    await prisma.lead.create({
      data: {
        fullName,
        email,
        phone,
        program: "WORK_AND_TRAVEL",
        status: "INTERESTED",
        source: "WEBSITE",
        sponsor: job.sponsor,
        notes: interestSummary,
      },
    });
  }

  // Notify active ADMIN and ADVISOR staff without affecting job quota
  const staffUsers = await prisma.user.findMany({
    where: {
      isActive: true,
      role: { in: ["ADMIN", "ADVISOR"] },
    },
    select: { id: true },
    take: 10,
  });

  if (staffUsers.length > 0) {
    await prisma.notification.createMany({
      data: staffUsers.map((u) => ({
        userId: u.id,
        type: "NEW_LEAD" as const,
        title: `💼 İş İlanına Yeni Aday İlgisi: ${fullName}`,
        message: `${job.jobTitle} (${job.location}) tanıtım linkinden ${fullName} (${phone}) bilgi talep etti.`,
        linkUrl: "/leads",
      })),
    });
  }

  revalidatePath("/leads");
  return { success: true };
}
