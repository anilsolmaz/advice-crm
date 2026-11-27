// actions/crm/academy-v2.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/auth/session";
import { logStudentActivity } from "@/lib/activity/activityLogger";

function revalidateAcademy(studentId?: string) {
  revalidatePath("/academy/v2");
  revalidatePath("/academy/students");
  if (studentId) revalidatePath(`/students/${studentId}`);
}

export async function createAcademyApplicationV2(input: {
  studentId: string;
  institutionName: string;
  country: string;
  courseName: string;
  degree: string;
  intake: string;
  providerId?: string | null;
  status?: string;
  commissionExpected?: number | null;
  commissionCurrency?: "GBP" | "EUR" | "USD" | "TRY";
}) {
  const staff = await requireStaff();

  if (!input.studentId || !input.institutionName.trim() || !input.courseName.trim()) {
    return { success: false, error: "Öğrenci, üniversite ve bölüm zorunludur." };
  }

  const appCode = `APP-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
  const status = input.status || "PREPARING";
  const isSent = status !== "PREPARING";

  const app = await prisma.academicApplication.create({
    data: {
      appCode,
      studentId: input.studentId,
      providerId: input.providerId || null,
      institutionName: input.institutionName.trim(),
      country: input.country.trim() || "UK",
      courseName: input.courseName.trim(),
      degree: input.degree.trim() || "Lisans",
      intake: input.intake.trim() || "2027 Güz",
      status,
      channelLocked: isSent,
      submittedAt: isSent ? new Date() : null,
      commissionExpected:
        input.commissionExpected !== undefined && input.commissionExpected !== null
          ? Number(input.commissionExpected)
          : null,
      commissionCurrency: input.commissionCurrency || "GBP",
      lastUpdatedAt: new Date(),
    },
  });

  await logStudentActivity({
    studentId: input.studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "PROGRAM_ENROLLED",
    title: `Yeni üniversite başvurusu açıldı: ${app.institutionName}`,
    description: `${app.courseName} (${app.degree}) · ${app.intake}`,
  });

  revalidateAcademy(input.studentId);
  return { success: true, id: app.id };
}

export async function updateAcademyApplicationStatus(
  applicationId: string,
  status: string,
  commissionStatus?: string,
) {
  const staff = await requireStaff();
  const app = await prisma.academicApplication.update({
    where: { id: applicationId },
    data: {
      status,
      ...(status !== "PREPARING" ? { channelLocked: true } : {}),
      ...(commissionStatus ? { commissionStatus } : {}),
      lastUpdatedAt: new Date(),
    },
  });

  await logStudentActivity({
    studentId: app.studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "STAGE_UPDATED",
    title: `${app.institutionName} başvuru durumu güncellendi: ${status}`,
  });

  revalidateAcademy(app.studentId);
  return { success: true };
}

export async function createApplicationTask(input: {
  title: string;
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  dueDate?: string;
  studentId?: string | null;
  applicationId?: string | null;
  assignedToId?: string | null;
}) {
  const staff = await requireStaff();
  if (!input.title.trim()) {
    return { success: false, error: "Görev başlığı zorunludur." };
  }

  const task = await prisma.task.create({
    data: {
      title: input.title.trim(),
      priority: input.priority || "NORMAL",
      status: "OPEN",
      program: "ACADEMY",
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
      studentId: input.studentId || null,
      applicationId: input.applicationId || null,
      assignedToId: input.assignedToId || staff.id,
      createdById: staff.id,
    },
  });

  if (input.applicationId) {
    await prisma.academicApplication.update({
      where: { id: input.applicationId },
      data: { lastUpdatedAt: new Date() },
    });
  }

  if (input.studentId) {
    await logStudentActivity({
      studentId: input.studentId,
      actorId: staff.id,
      actorName: staff.fullName,
      actorRole: staff.role,
      actionType: "TASK_CREATED",
      title: `Yeni görev oluşturuldu: ${task.title}`,
    });
  }

  revalidateAcademy(input.studentId || undefined);
  return { success: true, id: task.id };
}

export async function toggleTaskStatus(taskId: string, done: boolean) {
  const staff = await requireStaff();
  const task = await prisma.task.update({
    where: { id: taskId },
    data: {
      status: done ? "DONE" : "OPEN",
      completedAt: done ? new Date() : null,
    },
  });

  if (task.applicationId) {
    await prisma.academicApplication.update({
      where: { id: task.applicationId },
      data: { lastUpdatedAt: new Date() },
    });
  }

  if (task.studentId) {
    await logStudentActivity({
      studentId: task.studentId,
      actorId: staff.id,
      actorName: staff.fullName,
      actorRole: staff.role,
      actionType: "TASK_COMPLETED",
      title: done
        ? `Görev tamamlandı: ${task.title}`
        : `Görev yeniden açıldı: ${task.title}`,
    });
  }

  revalidateAcademy(task.studentId || undefined);
  return { success: true };
}

export async function createProviderDiscussion(input: {
  applicationId: string;
  providerId?: string | null;
  providerName: string;
  contactPerson?: string;
  summary: string;
  status: "AWAITING_REPLY" | "REPLIED" | "CLOSED";
  followUpDate?: string;
}) {
  const staff = await requireStaff();
  if (!input.applicationId || !input.summary.trim()) {
    return { success: false, error: "Başvuru ve görüşme özeti zorunludur." };
  }

  const app = await prisma.academicApplication.findUnique({
    where: { id: input.applicationId },
  });
  if (!app) return { success: false, error: "Başvuru bulunamadı." };

  await prisma.providerDiscussion.create({
    data: {
      applicationId: app.id,
      providerId: input.providerId || app.providerId || null,
      providerName: input.providerName.trim() || "Doğrudan / Üniversite",
      contactPerson: input.contactPerson?.trim() || null,
      summary: input.summary.trim(),
      status: input.status || "AWAITING_REPLY",
      followUpDate: input.followUpDate ? new Date(input.followUpDate) : null,
      createdById: staff.id,
    },
  });

  await prisma.academicApplication.update({
    where: { id: app.id },
    data: { lastUpdatedAt: new Date() },
  });

  await logStudentActivity({
    studentId: app.studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "PROVIDER_DISCUSSION_LOGGED",
    title: `Sağlayıcı görüşmesi eklendi (${input.providerName})`,
    description: input.summary.slice(0, 140),
  });

  revalidateAcademy(app.studentId);
  return { success: true };
}

export async function updateProviderDiscussionStatus(
  discussionId: string,
  status: "AWAITING_REPLY" | "REPLIED" | "CLOSED",
) {
  await requireStaff();
  const disc = await prisma.providerDiscussion.update({
    where: { id: discussionId },
    data: { status },
    include: { application: true },
  });

  await prisma.academicApplication.update({
    where: { id: disc.applicationId },
    data: { lastUpdatedAt: new Date() },
  });

  revalidateAcademy(disc.application.studentId);
  return { success: true };
}

export async function createCommissionRule(input: {
  providerId?: string | null;
  degree?: string;
  intake?: string;
  ratePercent?: number | null;
  fixedAmount?: number | null;
  currency: "GBP" | "EUR" | "USD" | "TRY";
  notes?: string;
}) {
  await requireStaff();
  await prisma.commissionRule.create({
    data: {
      providerId: input.providerId || null,
      degree: input.degree?.trim() || null,
      intake: input.intake?.trim() || null,
      ratePercent: input.ratePercent ? Number(input.ratePercent) : null,
      fixedAmount: input.fixedAmount ? Number(input.fixedAmount) : null,
      currency: input.currency || "GBP",
      notes: input.notes?.trim() || null,
    },
  });
  revalidateAcademy();
  return { success: true };
}
