// actions/crm/language.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/auth/session";
import { logStudentActivity } from "@/lib/activity/activityLogger";
import { sendNotification } from "@/lib/notifications/notificationEngine";
import type { Currency } from "@prisma/client";

function revalidateLanguage(studentId?: string) {
  revalidatePath("/language/workspace");
  revalidatePath("/language/students");
  revalidatePath("/language/catalog");
  if (studentId) revalidatePath(`/students/${studentId}`);
}

export async function updateLanguageInlineStatus(input: {
  studentId: string;
  stage?: string;
  visaStatus?: string;
}) {
  const staff = await requireStaff();
  const detail = await prisma.languageDetail.upsert({
    where: { studentId: input.studentId },
    create: {
      studentId: input.studentId,
      stage: input.stage || "ENROLLED",
      visaStatus: input.visaStatus || "NOT_STARTED",
    },
    update: {
      ...(input.stage ? { stage: input.stage } : {}),
      ...(input.visaStatus ? { visaStatus: input.visaStatus } : {}),
    },
  });

  await logStudentActivity({
    studentId: input.studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "STAGE_UPDATED",
    title: input.visaStatus
      ? `Dil okulu vize durumu güncellendi: ${input.visaStatus}`
      : `Dil okulu aşaması güncellendi: ${input.stage}`,
  });

  revalidateLanguage(input.studentId);
  return { success: true, detailId: detail.id };
}

export async function saveLanguageEnrollment(input: {
  studentId: string;
  partnerSchoolId?: string | null;
  schoolName?: string;
  targetCountry?: string;
  targetCity?: string;
  courseType?: string;
  weeksDuration?: number | null;
  startDate?: string | null;
  accommodationType?: string | null;
  accommodationProvider?: string | null;
  accommodationCheckIn?: string | null;
  accommodationCheckOut?: string | null;
  stage?: string;
  visaStatus?: string;
  preRegFee?: number | null;
  schoolFee?: number | null;
  accommodationFee?: number | null;
  feeCurrency?: Currency;
  commissionModel?: "GROSS_NET" | "COMMISSION_INVOICE";
  grossInvoiceAmount?: number | null;
  netInvoiceAmount?: number | null;
  grossInvoiceDone?: boolean;
  netInvoiceDone?: boolean;
  letterOfAcceptanceDone?: boolean;
  notes?: string | null;
}) {
  const staff = await requireStaff();

  const weeks = input.weeksDuration ? Number(input.weeksDuration) : null;
  const start = input.startDate ? new Date(input.startDate) : null;
  // Automatic end date calculation: startDate + weeks * 7 days
  const end =
    start && weeks && weeks > 0
      ? new Date(start.getTime() + weeks * 7 * 24 * 60 * 60 * 1000)
      : null;

  let resolvedSchoolName = input.schoolName?.trim() || null;
  let resolvedCountry = input.targetCountry?.trim() || null;
  let resolvedCity = input.targetCity?.trim() || null;

  if (input.partnerSchoolId) {
    const ps = await prisma.partnerSchool.findUnique({
      where: { id: input.partnerSchoolId },
    });
    if (ps) {
      resolvedSchoolName = ps.name;
      resolvedCountry = resolvedCountry || ps.country;
      resolvedCity = resolvedCity || ps.city;
    }
  }

  await prisma.languageDetail.upsert({
    where: { studentId: input.studentId },
    create: {
      studentId: input.studentId,
      partnerSchoolId: input.partnerSchoolId || null,
      schoolName: resolvedSchoolName,
      targetCountry: resolvedCountry,
      targetCity: resolvedCity,
      courseType: input.courseType?.trim() || null,
      weeksDuration: weeks,
      startDate: start,
      endDate: end,
      accommodationType: input.accommodationType?.trim() || null,
      accommodationProvider: input.accommodationProvider?.trim() || null,
      accommodationCheckIn: input.accommodationCheckIn
        ? new Date(input.accommodationCheckIn)
        : null,
      accommodationCheckOut: input.accommodationCheckOut
        ? new Date(input.accommodationCheckOut)
        : null,
      stage: input.stage || "ENROLLED",
      visaStatus: input.visaStatus || "NOT_STARTED",
      preRegFee: input.preRegFee != null ? Number(input.preRegFee) : null,
      schoolFee: input.schoolFee != null ? Number(input.schoolFee) : null,
      accommodationFee:
        input.accommodationFee != null ? Number(input.accommodationFee) : null,
      feeCurrency: input.feeCurrency || "GBP",
      commissionModel: input.commissionModel || "GROSS_NET",
      grossInvoiceAmount:
        input.grossInvoiceAmount != null ? Number(input.grossInvoiceAmount) : null,
      netInvoiceAmount:
        input.netInvoiceAmount != null ? Number(input.netInvoiceAmount) : null,
      grossInvoiceDone: Boolean(input.grossInvoiceDone),
      netInvoiceDone: Boolean(input.netInvoiceDone),
      letterOfAcceptanceDone: Boolean(input.letterOfAcceptanceDone),
      notes: input.notes?.trim() || null,
    },
    update: {
      partnerSchoolId: input.partnerSchoolId || null,
      schoolName: resolvedSchoolName,
      targetCountry: resolvedCountry,
      targetCity: resolvedCity,
      courseType: input.courseType?.trim() || null,
      weeksDuration: weeks,
      startDate: start,
      endDate: end,
      accommodationType: input.accommodationType?.trim() || null,
      accommodationProvider: input.accommodationProvider?.trim() || null,
      accommodationCheckIn: input.accommodationCheckIn
        ? new Date(input.accommodationCheckIn)
        : null,
      accommodationCheckOut: input.accommodationCheckOut
        ? new Date(input.accommodationCheckOut)
        : null,
      stage: input.stage || "ENROLLED",
      visaStatus: input.visaStatus || "NOT_STARTED",
      preRegFee: input.preRegFee != null ? Number(input.preRegFee) : null,
      schoolFee: input.schoolFee != null ? Number(input.schoolFee) : null,
      accommodationFee:
        input.accommodationFee != null ? Number(input.accommodationFee) : null,
      feeCurrency: input.feeCurrency || "GBP",
      commissionModel: input.commissionModel || "GROSS_NET",
      grossInvoiceAmount:
        input.grossInvoiceAmount != null ? Number(input.grossInvoiceAmount) : null,
      netInvoiceAmount:
        input.netInvoiceAmount != null ? Number(input.netInvoiceAmount) : null,
      grossInvoiceDone: Boolean(input.grossInvoiceDone),
      netInvoiceDone: Boolean(input.netInvoiceDone),
      letterOfAcceptanceDone: Boolean(input.letterOfAcceptanceDone),
      notes: input.notes?.trim() || null,
    },
  });

  await logStudentActivity({
    studentId: input.studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "PROFILE_UPDATED",
    title: "Dil okulu kayıt & mali bilgileri güncellendi",
    description: resolvedSchoolName
      ? `${resolvedSchoolName}${weeks ? ` · ${weeks} hafta` : ""}`
      : undefined,
  });

  revalidateLanguage(input.studentId);
  return { success: true };
}

// Direct payment recording for Language School (no installments per client feedback!)
export async function recordLanguageDirectPayment(input: {
  studentId: string;
  itemCategory: "PRE_REG" | "SCHOOL" | "ACCOMMODATION";
  amount: number;
  currency: Currency;
  paymentMethod?: string;
  weeksSold?: number | null;
  partnerSchoolId?: string | null;
  notes?: string;
}) {
  const staff = await requireStaff();
  if (!input.amount || Number(input.amount) <= 0) {
    return { success: false, error: "Geçerli bir ödeme tutarı giriniz." };
  }

  const labelMap = {
    PRE_REG: "Dil Okulu Ön Kayıt Ödemesi",
    SCHOOL: "Dil Okulu Eğitim Ödemesi",
    ACCOMMODATION: "Dil Okulu Konaklama Ödemesi",
  };
  const catMap = {
    PRE_REG: "TUITION",
    SCHOOL: "TUITION",
    ACCOMMODATION: "ACCOMMODATION_COMMISSION",
  };

  const student = await prisma.student.findUnique({
    where: { id: input.studentId },
    include: { user: true },
  });
  if (!student) return { success: false, error: "Öğrenci bulunamadı." };

  const description = `${labelMap[input.itemCategory]} — ${student.user.fullName}`;

  await prisma.$transaction(async (tx) => {
    await tx.payment.create({
      data: {
        studentId: input.studentId,
        description,
        totalAmount: Number(input.amount),
        currency: input.currency,
        status: "PAID",
        notes: input.notes || "Dil okulu doğrudan tahsilat (taksitsiz)",
        installments: {
          create: {
            sequence: 1,
            amount: Number(input.amount),
            currency: input.currency,
            dueDate: new Date(),
            status: "PAID",
            isPaid: true,
            paidAt: new Date(),
            paidAmount: Number(input.amount),
            paymentMethod: input.paymentMethod || "BANK_TRANSFER",
          },
        },
      },
    });

    await tx.accountingEntry.create({
      data: {
        type: "INCOME",
        category: catMap[input.itemCategory],
        studentId: input.studentId,
        partnerSchoolId: input.partnerSchoolId || null,
        advisorId: student.advisorId || staff.id,
        description,
        amount: Number(input.amount),
        currency: input.currency,
        paymentMethod: input.paymentMethod || "BANK_TRANSFER",
        weeksSold: input.weeksSold ? Number(input.weeksSold) : null,
        isPaid: true,
        notes: input.notes || null,
      },
    });
  });

  await logStudentActivity({
    studentId: input.studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "PAYMENT_RECORDED",
    title: `${labelMap[input.itemCategory]} tahsil edildi (${input.amount} ${input.currency})`,
    metadata: {
      itemCategory: input.itemCategory,
      amount: Number(input.amount),
      currency: input.currency,
      paymentMethod: input.paymentMethod || "BANK_TRANSFER",
      partnerSchoolId: input.partnerSchoolId || null,
      weeksSold: input.weeksSold ? Number(input.weeksSold) : null,
      notes: input.notes || null,
    },
  });

  revalidateLanguage(input.studentId);
  revalidatePath("/accounting");
  revalidatePath("/accounting/denetim");
  return { success: true };
}

export async function sendLanguageEnrollmentForm(studentId: string) {
  const staff = await requireStaff();
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { user: true, languageDetail: true },
  });
  if (!student) return { success: false, error: "Öğrenci bulunamadı." };

  const school = student.languageDetail?.schoolName || "Dil Okulu";
  const weeks = student.languageDetail?.weeksDuration
    ? `${student.languageDetail.weeksDuration} hafta`
    : "belirlenen süre";

  await sendNotification({
    to: { name: student.user.fullName, email: student.user.email },
    subject: `${school} — Enrollment Formu ve Kayıt Özeti`,
    content: `Merhaba ${student.user.fullName},\n\n${school} (${weeks}) için kayıt (Enrollment) formunuz hazırlanmıştır. Bilgilerinizi kontrol edip onaylamanızı rica ederiz.\n\nİyi çalışmalar,\n${staff.fullName} · Advice Yurtdışı Eğitim`,
    channel: "EMAIL",
  }).catch(() => null);

  await prisma.languageDetail.upsert({
    where: { studentId },
    create: { studentId, enrollmentFormSentAt: new Date() },
    update: { enrollmentFormSentAt: new Date() },
  });

  await logStudentActivity({
    studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "EMAIL_SENT",
    title: `Enrollment Formu gönderildi (${school})`,
    description: `Alıcı: ${student.user.email}`,
  });

  revalidateLanguage(studentId);
  return { success: true };
}

export async function createLanguagePartnerSchool(input: {
  name: string;
  country: string;
  city?: string;
  commissionRate?: number | null;
  weeklyPrice?: number | null;
  currency: Currency;
  programsOffered: string[];
  invoiceInfo?: string;
  contactEmail?: string;
  website?: string;
  notes?: string;
}) {
  await requireStaff();
  if (!input.name.trim() || !input.country.trim()) {
    return { success: false, error: "Okul adı ve ülke zorunludur." };
  }

  await prisma.partnerSchool.create({
    data: {
      name: input.name.trim(),
      country: input.country.trim(),
      city: input.city?.trim() || null,
      programType: "LANGUAGE_SCHOOL",
      commissionRate: input.commissionRate ? Number(input.commissionRate) : null,
      weeklyPrice: input.weeklyPrice ? Number(input.weeklyPrice) : null,
      currency: input.currency || "GBP",
      programsOffered: input.programsOffered.filter(Boolean),
      invoiceInfo: input.invoiceInfo?.trim() || null,
      contactEmail: input.contactEmail?.trim() || null,
      website: input.website?.trim() || null,
      notes: input.notes?.trim() || null,
    },
  });

  revalidateLanguage();
  revalidatePath("/schools");
  return { success: true };
}

export async function createLanguageTask(input: {
  title: string;
  studentId?: string | null;
  dueDate?: string;
  priority?: "LOW" | "NORMAL" | "HIGH" | "URGENT";
}) {
  const staff = await requireStaff();
  if (!input.title.trim()) return { success: false, error: "Görev başlığı zorunludur." };

  await prisma.task.create({
    data: {
      title: input.title.trim(),
      program: "LANGUAGE_SCHOOL",
      priority: input.priority || "NORMAL",
      status: "OPEN",
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
      studentId: input.studentId || null,
      assignedToId: staff.id,
      createdById: staff.id,
    },
  });

  revalidateLanguage(input.studentId || undefined);
  return { success: true };
}

export async function toggleLanguageTask(taskId: string, done: boolean) {
  await requireStaff();
  await prisma.task.update({
    where: { id: taskId },
    data: { status: done ? "DONE" : "OPEN", completedAt: done ? new Date() : null },
  });
  revalidateLanguage();
  return { success: true };
}
