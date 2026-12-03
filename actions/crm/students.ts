// actions/crm/students.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  requireStaff,
  isAdvisorOrAdmin,
  hasAccountingAccess,
  canStaffAccessStudent,
} from "@/lib/auth/session";
import { syncInstallmentToLedger } from "@/lib/accounting/ledgerSync";
import type { Prisma } from "@prisma/client";

export type StudentActionState =
  | { success: true }
  | { success: false; error: string };

// ── updateStudentProfile ──────────────────────────────────────────────────────

export async function updateStudentProfile(
  studentId: string,
  data: Prisma.StudentProfileUpdateInput,
): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "Bu işlem için danışman veya yönetici yetkisi gereklidir." };
  }

  await prisma.studentProfile.upsert({
    where: { studentId },
    update: data,
    create: {
      studentId,
      nationalId: (data.nationalId as string) ?? "",
      dateOfBirth: (data.dateOfBirth as Date) ?? new Date(),
      placeOfBirth: (data.placeOfBirth as string) ?? "",
    },
  });

  revalidatePath(`/students/${studentId}`);
  return { success: true };
}

// ── updateWatDetail ───────────────────────────────────────────────────────────

export async function updateWatDetail(
  studentId: string,
  data: Prisma.WatDetailUpdateInput,
): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "Bu işlem için danışman veya yönetici yetkisi gereklidir." };
  }

  const { id: _id, studentId: _sId, ...createData } = data as any;

  await prisma.watDetail.upsert({
    where: { studentId },
    update: data,
    create: { studentId, ...createData },
  });

  revalidatePath(`/students/${studentId}`);
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  return { success: true };
}

// ── updateAcademyDetail ───────────────────────────────────────────────────────

export async function updateAcademyDetail(
  studentId: string,
  data: Prisma.AcademyDetailUpdateInput,
): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "Bu işlem için danışman veya yönetici yetkisi gereklidir." };
  }

  const { id: _id, studentId: _sId, ...createData } = data as any;

  await prisma.academyDetail.upsert({
    where: { studentId },
    update: data,
    create: { studentId, ...createData },
  });

  revalidatePath(`/students/${studentId}`);
  return { success: true };
}

// ── advanceWatStep ────────────────────────────────────────────────────────────

export async function advanceWatStep(
  studentId: string,
  stepNumber: number,
  force = false,
): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "WAT aşama güncellemesi için danışman veya yönetici yetkisi gereklidir." };
  }

  const stageMap: Record<number, string> = {
    1: "PRE_REGISTRATION",
    2: "DOCUMENT_COLLECTION",
    3: "SPONSOR_INTERVIEW",
    4: "JOB_PLACEMENT",
    5: "SEVIS_DS2019",
    6: "VISA_PROCESS",
    7: "ORIENTATION_FLIGHT",
    8: "PROGRAM_COMPLETED",
  };

  const nextStage = stageMap[stepNumber];
  if (!nextStage) {
    return { success: false, error: "Geçersiz süreç adımı." };
  }

  // Stage Gating: Require approved/uploaded core documents before Visa/Orientation/Departure
  if (stepNumber >= 5 && !force && staff.role !== "ADMIN") {
    const docs = await prisma.document.findMany({
      where: {
        studentId,
        type: { in: ["PASSPORT", "STUDENT_CERTIFICATE"] },
        verificationStatus: "APPROVED",
      },
      select: { type: true },
    });
    const approvedTypes = new Set(docs.map((d) => d.type));
    const missing: string[] = [];
    if (!approvedTypes.has("PASSPORT")) missing.push("Pasaport");
    if (!approvedTypes.has("STUDENT_CERTIFICATE")) missing.push("Öğrenci Belgesi");
    if (missing.length > 0) {
      return {
        success: false,
        error: `SEVIS/DS-2019 ve sonraki aşamalara geçmeden önce şu zorunlu belgeler onaylanmalıdır: ${missing.join(", ")}`,
      };
    }
  }

  const extraUpdate: Prisma.WatDetailUpdateInput =
    stepNumber === 3
      ? { sponsorInterviewPassed: true, sponsorInterviewDate: new Date() }
      : stepNumber === 6
      ? { visaApproved: true, visaStatus: "VISA_APPROVED" }
      : stepNumber === 7
      ? { orientationCompleted: true, orientationDate: new Date() }
      : stepNumber === 8
      ? { programCompleted: true }
      : {};

  await prisma.watDetail.upsert({
    where: { studentId },
    update: {
      currentStage: nextStage,
      ...extraUpdate,
    },
    create: {
      studentId,
      currentStage: nextStage,
      ...(stepNumber === 3
        ? { sponsorInterviewPassed: true, sponsorInterviewDate: new Date() }
        : {}),
      ...(stepNumber === 6 ? { visaApproved: true, visaStatus: "VISA_APPROVED" } : {}),
      ...(stepNumber === 7
        ? { orientationCompleted: true, orientationDate: new Date() }
        : {}),
      ...(stepNumber === 8 ? { programCompleted: true } : {}),
    },
  });

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { user: true },
  });

  if (student?.user) {
    const stepLabels: Record<number, string> = {
      1: "Ön Kayıt & Sözleşme",
      2: "Evrak Toplama",
      3: "Sponsor Mülakatı",
      4: "İş Yerleştirme",
      5: "SEVIS & DS-2019",
      6: "Vize Randevusu & Sonuç",
      7: "Uçuş / Oryantasyon",
      8: "Program Sonu",
    };

    const { triggerStepperStatusNotification } = await import(
      "@/lib/notifications/notificationEngine"
    );
    await triggerStepperStatusNotification({
      studentName: student.user.fullName,
      email: student.user.email,
      phone: student.user.phone || undefined,
      stepNumber,
      stepLabel: stepLabels[stepNumber] || `Adım ${stepNumber}`,
    });
  }

  revalidatePath(`/students/${studentId}`);
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  revalidatePath("/wat/students");
  return { success: true };
}

// ── toggleInstallmentPaid ─────────────────────────────────────────────────────

export async function toggleInstallmentPaid(
  installmentId: string,
  isPaid: boolean,
): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!hasAccountingAccess(staff)) {
    return {
      success: false,
      error: "Taksit tahsilatı ve muhasebe işlemleri için muhasebe yetkisi gereklidir.",
    };
  }

  const updated = await prisma.$transaction(async (tx) => {
    const inst = await tx.installment.update({
      where: { id: installmentId },
      data: {
        isPaid,
        paidAt: isPaid ? new Date() : null,
      },
      include: {
        payment: {
          include: {
            installments: true,
            student: {
              include: { user: true },
            },
          },
        },
      },
    });

    const allInsts = inst.payment.installments.map((i) =>
      i.id === inst.id ? { ...i, isPaid } : i,
    );
    const allPaid = allInsts.every((i) => i.isPaid);
    const anyPaid = allInsts.some((i) => i.isPaid);

    await tx.payment.update({
      where: { id: inst.paymentId },
      data: {
        status: allPaid ? "PAID" : anyPaid ? "PARTIALLY_PAID" : "PENDING",
      },
    });

    if (isPaid) {
      const existingEntry = await tx.accountingEntry.findFirst({
        where: { installmentId: inst.id },
      });
      if (!existingEntry) {
        await tx.accountingEntry.create({
          data: {
            studentId: inst.payment.studentId,
            installmentId: inst.id,
            advisorId: staff.id,
            type: "INCOME",
            category: "TUITION",
            amount: inst.amount,
            currency: inst.currency,
            paymentMethod: inst.paymentMethod || "BANK_TRANSFER",
            description: `${inst.payment.description} - ${inst.sequence}. Taksit Tahsilatı`,
          },
        });
      }

      await tx.activityLog.create({
        data: {
          studentId: inst.payment.studentId,
          actorId: staff.id,
          actorName: staff.fullName,
          actorRole: staff.role,
          actionType: "INSTALLMENT_PAID",
          title: `${inst.sequence}. Taksit Ödemesi Onaylandı (${Number(inst.amount)} ${inst.currency})`,
          description: `${inst.payment.description} · Ödeme Yöntemi: ${inst.paymentMethod || "BANK_TRANSFER"}`,
        },
      });
    } else {
      // Revert associated income entry so paid->unpaid->paid never creates duplicate accounting records
      await tx.accountingEntry.deleteMany({
        where: { installmentId: inst.id },
      });

      await tx.activityLog.create({
        data: {
          studentId: inst.payment.studentId,
          actorId: staff.id,
          actorName: staff.fullName,
          actorRole: staff.role,
          actionType: "INSTALLMENT_REVERTED",
          title: `${inst.sequence}. Taksit Ödemesi Geri Alındı (${Number(inst.amount)} ${inst.currency})`,
          description: `${inst.payment.description}`,
        },
      });
    }

    await syncInstallmentToLedger(tx, {
      installmentId: inst.id,
      studentId: inst.payment.studentId,
      program: inst.payment.student.program,
      amount: Number(inst.amount),
      currency: inst.currency,
      paymentMethod: inst.paymentMethod || "BANK_TRANSFER",
      description: `${inst.payment.description} - ${inst.sequence}. Taksit (${inst.payment.student.user.fullName})`,
      isPaid,
      actorId: staff.id,
    });

    return inst;
  });

  if (isPaid && updated.payment?.student?.user) {
    const studentUser = updated.payment.student.user;
    const { sendNotification } = await import(
      "@/lib/notifications/notificationEngine"
    );
    await sendNotification({
      to: {
        name: studentUser.fullName,
        email: studentUser.email,
        phone: studentUser.phone || undefined,
      },
      subject: "Ödemeniz Onaylandı - Advice Yurtdışı Eğitim",
      content: `Sayın ${studentUser.fullName}, ${updated.amount} ${updated.currency} tutarındaki ödemeniz danışmanınız ve muhasebe tarafından onaylanmıştır.`,
      channel: "BOTH",
    });
  }

  revalidatePath("/students");
  revalidatePath("/wat/students");
  revalidatePath("/academy/students");
  revalidatePath("/language/students");
  revalidatePath("/summer-camp/students");
  revalidatePath("/visa/students");
  revalidatePath(`/students/${updated.payment.studentId}`);
  revalidatePath("/odemelerim");
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  revalidatePath("/accounting");
  revalidatePath("/accounting/ledger");
  return { success: true };
}

// ── approveStudentChange ──────────────────────────────────────────────────────

export async function approveStudentChange(
  approvalId: string,
): Promise<StudentActionState> {
  const advisor = await requireStaff();

  const approval = await prisma.pendingApproval.findUnique({
    where: { id: approvalId },
    include: {
      student: {
        include: { user: true },
      },
    },
  });
  if (!approval) return { success: false, error: "Onay kaydı bulunamadı." };

  const newData = approval.newData as Record<string, unknown>;

  await prisma.$transaction(async (tx) => {
    switch (approval.entityType) {
      case "STUDENT_PROFILE":
        await tx.studentProfile.upsert({
          where: { studentId: approval.studentId },
          update: newData,
          create: {
            studentId: approval.studentId,
            nationalId: (newData.nationalId as string) ?? "",
            dateOfBirth: new Date(
              (newData.dateOfBirth as string) ?? "2000-01-01",
            ),
            placeOfBirth: (newData.placeOfBirth as string) ?? "",
            ...newData,
          },
        });
        break;
      case "WAT_DETAIL":
        await tx.watDetail.upsert({
          where: { studentId: approval.studentId },
          update: newData,
          create: { studentId: approval.studentId, ...newData },
        });
        break;
      case "DOCUMENT":
        if (approval.entityId) {
          await tx.document.update({
            where: { id: approval.entityId },
            data: {
              verificationStatus: "APPROVED",
              rejectionReason: null,
            },
          });
        }
        break;
      default:
        break;
    }

    await tx.pendingApproval.update({
      where: { id: approvalId },
      data: {
        status: "APPROVED",
        reviewedById: advisor.id,
        reviewedAt: new Date(),
      },
    });
  });

  if (approval.student?.user) {
    const { triggerReviewDecisionNotification } = await import(
      "@/lib/notifications/notificationEngine"
    );
    await triggerReviewDecisionNotification({
      studentName: approval.student.user.fullName,
      email: approval.student.user.email,
      phone: approval.student.user.phone || undefined,
      isApproved: true,
      entityName:
        approval.entityType === "STUDENT_PROFILE"
          ? "Profil Bilgileri"
          : approval.entityType === "DOCUMENT"
          ? "Yüklenen Evrak"
          : "Program Bilgileri",
    });
  }

  revalidatePath("/students");
  revalidatePath(`/students/${approval.studentId}`);
  revalidatePath("/approvals");
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  revalidatePath("/belgelerim");
  return { success: true };
}

// ── requestRevision ───────────────────────────────────────────────────────────

export async function requestRevision(
  approvalId: string,
  rejectionReason: string,
): Promise<StudentActionState> {
  const advisor = await requireStaff();

  const updatedApproval = await prisma.$transaction(async (tx) => {
    const app = await tx.pendingApproval.update({
      where: { id: approvalId },
      data: {
        status: "REVISION_REQUESTED",
        rejectionReason,
        reviewedById: advisor.id,
        reviewedAt: new Date(),
      },
      include: {
        student: {
          include: { user: true },
        },
      },
    });

    if (app.entityType === "DOCUMENT" && app.entityId) {
      await tx.document.update({
        where: { id: app.entityId },
        data: {
          verificationStatus: "REVISION_REQUESTED",
          rejectionReason,
        },
      });
    }

    return app;
  });

  if (updatedApproval.student?.user) {
    const { triggerReviewDecisionNotification } = await import(
      "@/lib/notifications/notificationEngine"
    );
    await triggerReviewDecisionNotification({
      studentName: updatedApproval.student.user.fullName,
      email: updatedApproval.student.user.email,
      phone: updatedApproval.student.user.phone || undefined,
      isApproved: false,
      rejectionReason,
      entityName:
        updatedApproval.entityType === "STUDENT_PROFILE"
          ? "Profil Bilgileri"
          : updatedApproval.entityType === "DOCUMENT"
          ? "Yüklenen Evrak"
          : "Program Bilgileri",
    });
  }

  revalidatePath("/approvals");
  revalidatePath(`/students/${updatedApproval.studentId}`);
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  revalidatePath("/belgelerim");
  return { success: true };
}

// ── updateLanguageDetail ──────────────────────────────────────────────────────

export async function updateLanguageDetail(
  studentId: string,
  data: Prisma.LanguageDetailUpdateInput,
): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "Bu işlem için danışman veya yönetici yetkisi gereklidir." };
  }

  const { id: _id, studentId: _sId, ...createData } = data as any;

  await prisma.languageDetail.upsert({
    where: { studentId },
    update: data,
    create: { studentId, ...createData },
  });

  revalidatePath(`/students/${studentId}`);
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  return { success: true };
}

// ── updateSummerCampDetail ───────────────────────────────────────────────────

export async function updateSummerCampDetail(
  studentId: string,
  data: Prisma.SummerCampDetailUpdateInput,
): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "Bu işlem için danışman veya yönetici yetkisi gereklidir." };
  }

  const { id: _id, studentId: _sId, ...createData } = data as any;

  await prisma.summerCampDetail.upsert({
    where: { studentId },
    update: data,
    create: { studentId, ...createData },
  });

  revalidatePath(`/students/${studentId}`);
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  return { success: true };
}

// ── updateVisaDetail ─────────────────────────────────────────────────────────

export async function updateVisaDetail(
  studentId: string,
  data: Prisma.VisaDetailUpdateInput,
): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "Bu işlem için danışman veya yönetici yetkisi gereklidir." };
  }

  const { id: _id, studentId: _sId, ...createData } = data as any;

  await prisma.visaDetail.upsert({
    where: { studentId },
    update: data,
    create: { studentId, ...createData },
  });

  revalidatePath(`/students/${studentId}`);
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  return { success: true };
}

// ── reviewStudentDocument (Direct Advisor Verify/Reject in Student Tab) ───────

export async function reviewStudentDocument(
  documentId: string,
  decision: "APPROVED" | "REVISION_REQUESTED",
  rejectionReason?: string,
): Promise<StudentActionState> {
  const advisor = await requireStaff();
  if (!isAdvisorOrAdmin(advisor)) {
    return { success: false, error: "Belge inceleme yetkisi danışman ve yöneticilere aittir." };
  }

  const doc = await prisma.document.findUnique({
    where: { id: documentId },
  });
  if (!doc) return { success: false, error: "Belge bulunamadı." };

  await prisma.$transaction(async (tx) => {
    await tx.document.update({
      where: { id: documentId },
      data: {
        verificationStatus: decision,
        rejectionReason:
          decision === "REVISION_REQUESTED"
            ? rejectionReason || "Belge uygun değil, lütfen yeniden yükleyin."
            : null,
      },
    });

    await tx.pendingApproval.updateMany({
      where: { entityId: documentId, status: "PENDING" },
      data: {
        status: decision,
        rejectionReason:
          decision === "REVISION_REQUESTED" ? rejectionReason : null,
        reviewedById: advisor.id,
        reviewedAt: new Date(),
      },
    });

    await tx.activityLog.create({
      data: {
        studentId: doc.studentId,
        actorId: advisor.id,
        actorName: advisor.fullName,
        actorRole: advisor.role,
        actionType: decision === "APPROVED" ? "DOCUMENT_APPROVED" : "DOCUMENT_REVISION",
        title:
          decision === "APPROVED"
            ? `Belge Onaylandı: ${doc.type}`
            : `Belge İçin Revize İstendi: ${doc.type}`,
        description:
          decision === "REVISION_REQUESTED"
            ? `Sebep: ${rejectionReason || "Belge uygun değil"} (${doc.fileName})`
            : `Dosya: ${doc.fileName}`,
      },
    });
  });

  revalidatePath("/students");
  revalidatePath("/wat/students");
  revalidatePath("/academy/students");
  revalidatePath("/language/students");
  revalidatePath("/summer-camp/students");
  revalidatePath("/visa/students");
  revalidatePath(`/students/${doc.studentId}`);
  revalidatePath("/approvals");
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  revalidatePath("/belgelerim");
  return { success: true };
}

// ── uploadDocumentByAdvisor (Advisor uploads DS-2019, Job Offer, LOA, etc.) ───

export async function uploadDocumentByAdvisor(params: {
  studentId: string;
  type: any;
  fileName: string;
  fileUrl: string;
  notes?: string;
}): Promise<StudentActionState> {
  const advisor = await requireStaff();
  if (!isAdvisorOrAdmin(advisor)) {
    return { success: false, error: "Belge yükleme yetkisi danışman ve yöneticilere aittir." };
  }

  const existing = await prisma.document.findFirst({
    where: { studentId: params.studentId, type: params.type },
  });

  if (existing) {
    await prisma.document.update({
      where: { id: existing.id },
      data: {
        fileName: params.fileName,
        fileUrl: params.fileUrl,
        verificationStatus: "APPROVED",
        rejectionReason: null,
        uploadedByStudent: false,
        notes: params.notes || null,
      },
    });
  } else {
    await prisma.document.create({
      data: {
        studentId: params.studentId,
        type: params.type,
        fileName: params.fileName,
        fileUrl: params.fileUrl,
        verificationStatus: "APPROVED",
        uploadedByStudent: false,
        notes: params.notes || null,
      },
    });
  }

  await prisma.activityLog.create({
    data: {
      studentId: params.studentId,
      actorId: advisor.id,
      actorName: advisor.fullName,
      actorRole: advisor.role,
      actionType: "DOCUMENT_UPLOADED",
      title: `Danışman Belge Yükledi: ${params.type}`,
      description: `${params.fileName}${params.notes ? ` · Not: ${params.notes}` : ""}`,
    },
  });

  revalidatePath("/students");
  revalidatePath("/wat/students");
  revalidatePath("/academy/students");
  revalidatePath("/language/students");
  revalidatePath("/summer-camp/students");
  revalidatePath("/visa/students");
  revalidatePath(`/students/${params.studentId}`);
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  revalidatePath("/belgelerim");
  return { success: true };
}

// ── createStudentPaymentPlan (Advisor creates payment & installments) ─────────

export async function createStudentPaymentPlan(params: {
  studentId: string;
  description: string;
  totalAmount: number;
  currency: "USD" | "EUR" | "GBP" | "TRY";
  installmentCount: number;
  firstDueDate: string;
  preRegistrationFee?: number;
  preRegistrationPaid?: boolean;
  customInstallments?: { amount: number; dueDate: string; notes?: string }[];
}): Promise<StudentActionState> {
  const advisor = await requireStaff();
  if (!hasAccountingAccess(advisor)) {
    return { success: false, error: "Ödeme planı oluşturma için muhasebe yetkisi gereklidir." };
  }

  const total = Number(params.totalAmount) || 0;
  const preReg = Math.max(0, Number(params.preRegistrationFee) || 0);
  if (total <= 0) {
    return { success: false, error: "Geçerli bir toplam tutar giriniz." };
  }
  if (preReg > total) {
    return { success: false, error: "Ön kayıt ücreti toplam tutardan büyük olamaz." };
  }

  const remaining = Math.round((total - preReg) * 100) / 100;
  const start = params.firstDueDate ? new Date(params.firstDueDate) : new Date();

  const installmentsData: Array<{
    sequence: number;
    amount: number;
    currency: "USD" | "EUR" | "GBP" | "TRY";
    dueDate: Date;
    isPaid: boolean;
    paidAt?: Date | null;
    paidAmount?: number | null;
    status: string;
    notes?: string;
  }> = [];

  let seq = 1;
  if (preReg > 0) {
    const isPaid = Boolean(params.preRegistrationPaid);
    installmentsData.push({
      sequence: seq++,
      amount: preReg,
      currency: params.currency,
      dueDate: start,
      isPaid,
      paidAt: isPaid ? new Date() : null,
      paidAmount: isPaid ? preReg : null,
      status: isPaid ? "PAID" : "PENDING",
      notes: "Ön Kayıt Ücreti",
    });
  }

  if (params.customInstallments && params.customInstallments.length > 0) {
    const sumCustom =
      Math.round(
        params.customInstallments.reduce((s, x) => s + (Number(x.amount) || 0), 0) * 100,
      ) / 100;
    if (Math.abs(sumCustom - remaining) > 0.05) {
      return {
        success: false,
        error: `Taksitlerin toplamı (${sumCustom} ${params.currency}) kalan tutarla (${remaining} ${params.currency}) eşleşmiyor!`,
      };
    }
    for (const item of params.customInstallments) {
      installmentsData.push({
        sequence: seq++,
        amount: Number(item.amount),
        currency: params.currency,
        dueDate: item.dueDate ? new Date(item.dueDate) : start,
        isPaid: false,
        status: "PENDING",
        notes: item.notes || undefined,
      });
    }
  } else if (remaining > 0) {
    const count = Math.max(1, Math.min(12, Number(params.installmentCount) || 1));
    const perInstallment = Math.round((remaining / count) * 100) / 100;
    for (let idx = 0; idx < count; idx++) {
      const due = new Date(start);
      due.setMonth(due.getMonth() + idx + (preReg > 0 ? 1 : 0));
      const amount =
        idx === count - 1
          ? Math.round((remaining - perInstallment * (count - 1)) * 100) / 100
          : perInstallment;
      installmentsData.push({
        sequence: seq++,
        amount,
        currency: params.currency,
        dueDate: due,
        isPaid: false,
        status: "PENDING",
      });
    }
  }

  const allPaid = installmentsData.every((i) => i.isPaid);
  const anyPaid = installmentsData.some((i) => i.isPaid);

  await prisma.payment.create({
    data: {
      studentId: params.studentId,
      description: params.description || "Program Danışmanlık & Kayıt Bedeli",
      totalAmount: total,
      currency: params.currency,
      status: allPaid ? "PAID" : anyPaid ? "PARTIALLY_PAID" : "PENDING",
      dueDate: start,
      installments: {
        create: installmentsData,
      },
    },
  });

  await prisma.activityLog.create({
    data: {
      studentId: params.studentId,
      actorId: advisor.id,
      actorName: advisor.fullName,
      actorRole: advisor.role,
      actionType: "PAYMENT_PLAN_CREATED",
      title: `Yeni Ödeme Planı Oluşturuldu: ${total} ${params.currency} (${installmentsData.length} Kalem)`,
      description: params.description || "Program Danışmanlık & Kayıt Bedeli",
    },
  });

  revalidatePath(`/students/${params.studentId}`);
  revalidatePath("/odemelerim");
  revalidatePath("/accounting");
  return { success: true };
}

// ── updateWatVisaDetails (WAT Vize Detayları sekmesi) ────────────────────────

export async function updateWatVisaDetails(
  studentId: string,
  input: {
    visaStatus: string;
    visaInterviewDate?: string | null;
    secondVisaInterviewDate?: string | null;
    thirdVisaInterviewDate?: string | null;
    isGroupInterview: boolean;
    visaCity?: string | null;
  },
): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "Vize statüsü güncelleme yetkiniz yok." };
  }

  const isApproved = input.visaStatus === "VISA_APPROVED";
  const now = new Date();

  const current = await prisma.watDetail.findUnique({ where: { studentId } });
  let nextStage = current?.currentStage || "PRE_REGISTRATION";
  if (isApproved) {
    nextStage = "VISA_APPROVED";
  } else if (input.visaStatus === "VISA_DENIED") {
    nextStage = "VISA_DENIED";
  } else if (input.visaStatus === "ADMIN_PROCESSING") {
    nextStage = "ADMIN_PROCESSING";
  } else if (input.visaInterviewDate) {
    nextStage = "VISA_APPOINTMENT";
  }

  await prisma.watDetail.upsert({
    where: { studentId },
    update: {
      visaStatus: input.visaStatus,
      visaApproved: isApproved,
      visaInterviewDate: input.visaInterviewDate ? new Date(input.visaInterviewDate) : null,
      secondVisaInterviewDate: input.secondVisaInterviewDate
        ? new Date(input.secondVisaInterviewDate)
        : null,
      thirdVisaInterviewDate: input.thirdVisaInterviewDate
        ? new Date(input.thirdVisaInterviewDate)
        : null,
      isGroupInterview: input.isGroupInterview,
      visaCity: input.visaCity || null,
      visaLastModifiedBy: staff.fullName,
      visaLastModifiedAt: now,
      currentStage: nextStage,
    },
    create: {
      studentId,
      visaStatus: input.visaStatus,
      visaApproved: isApproved,
      visaInterviewDate: input.visaInterviewDate ? new Date(input.visaInterviewDate) : null,
      secondVisaInterviewDate: input.secondVisaInterviewDate
        ? new Date(input.secondVisaInterviewDate)
        : null,
      thirdVisaInterviewDate: input.thirdVisaInterviewDate
        ? new Date(input.thirdVisaInterviewDate)
        : null,
      isGroupInterview: input.isGroupInterview,
      visaCity: input.visaCity || null,
      visaLastModifiedBy: staff.fullName,
      visaLastModifiedAt: now,
      currentStage: nextStage,
    },
  });

  await prisma.activityLog.create({
    data: {
      studentId,
      actorId: staff.id,
      actorName: staff.fullName,
      actorRole: staff.role,
      actionType: "STAGE_UPDATED",
      title: `Vize Detayları Güncellendi (${input.visaStatus})`,
      description: `${input.visaCity || "Şehir belirtilmedi"} · ${input.isGroupInterview ? "Grup Mülakatı" : "Bireysel Mülakat"}`,
    },
  });

  revalidatePath(`/students/${studentId}`);
  revalidatePath("/groups");
  revalidatePath("/wat/reports");
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  return { success: true };
}

// ── updateStudentAvatar (Advisor uploads student photo) ──────────────────────

export async function updateStudentAvatar(
  studentId: string,
  avatarUrl: string,
): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "Fotoğraf güncelleme yetkiniz yok." };
  }
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { userId: true },
  });
  if (!student) return { success: false, error: "Öğrenci bulunamadı." };

  await prisma.user.update({
    where: { id: student.userId },
    data: { avatarUrl },
  });

  await prisma.activityLog.create({
    data: {
      studentId,
      actorId: staff.id,
      actorName: staff.fullName,
      actorRole: staff.role,
      actionType: "PROFILE_UPDATED",
      title: "Öğrenci profil fotoğrafı güncellendi",
    },
  });

  revalidatePath(`/students/${studentId}`);
  revalidatePath(`/students/${studentId}/cv`);
  return { success: true };
}

// ── updateWatCieeSection (Advisor edits CIEE Personal / Contact / Edu / Program)

export async function updateWatCieeSection(
  studentId: string,
  payload: {
    user?: { fullName?: string; phone?: string };
    profile?: Record<string, any>;
    wat?: Record<string, any>;
  },
): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "Profil güncelleme yetkiniz yok." };
  }
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true, userId: true },
  });
  if (!student) return { success: false, error: "Öğrenci bulunamadı." };

  if (payload.user) {
    await prisma.user.update({
      where: { id: student.userId },
      data: {
        ...(payload.user.fullName ? { fullName: payload.user.fullName } : {}),
        ...(payload.user.phone !== undefined ? { phone: payload.user.phone } : {}),
      },
    });
  }

  if (payload.profile) {
    const p = { ...payload.profile };
    for (const df of ["dateOfBirth", "passportIssueDate", "passportExpiry"]) {
      if (df in p) {
        p[df] = p[df] ? new Date(p[df]) : null;
      }
    }
    if ("universityGpa" in p) {
      p.universityGpa = p.universityGpa !== "" && p.universityGpa !== null ? Number(p.universityGpa) : null;
    }
    await prisma.studentProfile.upsert({
      where: { studentId },
      update: p,
      create: {
        studentId,
        nationalId: (p.nationalId as string) || "",
        dateOfBirth: (p.dateOfBirth as Date) || new Date("2002-01-01"),
        placeOfBirth: (p.placeOfBirth as string) || "",
        ...p,
      },
    });
  }

  if (payload.wat) {
    const w = { ...payload.wat };
    for (const df of ["jobStartDate", "jobEndDate", "usArrivalDate", "usDepartureDate"]) {
      if (df in w) {
        w[df] = w[df] ? new Date(w[df]) : null;
      }
    }
    await prisma.watDetail.upsert({
      where: { studentId },
      update: w,
      create: { studentId, ...w },
    });
  }

  await prisma.activityLog.create({
    data: {
      studentId,
      actorId: staff.id,
      actorName: staff.fullName,
      actorRole: staff.role,
      actionType: "PROFILE_UPDATED",
      title: "Danışman profil / program bilgilerini güncelledi",
    },
  });

  revalidatePath(`/students/${studentId}`);
  revalidatePath(`/students/${studentId}/cv`);
  revalidatePath("/wat/students");
  revalidatePath("/wat/reports");
  return { success: true };
}

// ── enrollExistingStudentInNewProgram (Multi-program / Multi-year enrollment) ─

export async function enrollExistingStudentInNewProgram(params: {
  sourceStudentId: string;
  program: "WORK_AND_TRAVEL" | "ACADEMY" | "LANGUAGE_SCHOOL" | "SUMMER_CAMP" | "VISA_CONSULTING";
  termYear: number;
  enrollmentLabel?: string;
}): Promise<StudentActionState & { newStudentId?: string }> {
  const advisor = await requireStaff();
  if (!isAdvisorOrAdmin(advisor)) {
    return { success: false, error: "Yeni program kaydı açma yetkiniz yok." };
  }

  const sourceStudent = await prisma.student.findUnique({
    where: { id: params.sourceStudentId },
    include: { user: true, profile: true },
  });

  if (!sourceStudent) {
    return { success: false, error: "Öğrenci bulunamadı." };
  }

  const programNameMap: Record<string, string> = {
    WORK_AND_TRAVEL: "Work & Travel",
    ACADEMY: "Akademik Program",
    LANGUAGE_SCHOOL: "Dil Okulu",
    SUMMER_CAMP: "Yaz Kampı",
    VISA_CONSULTING: "Vize Danışmanlığı",
  };

  const label =
    params.enrollmentLabel?.trim() ||
    `${programNameMap[params.program] || params.program} ${params.termYear}`;

  const newEnrollment = await prisma.$transaction(async (tx) => {
    const created = await tx.student.create({
      data: {
        userId: sourceStudent.userId,
        advisorId: advisor.id,
        program: params.program,
        termYear: Number(params.termYear) || new Date().getFullYear(),
        enrollmentLabel: label,
        isActive: true,
      },
    });

    const p = sourceStudent.profile;
    await tx.studentProfile.create({
      data: {
        studentId: created.id,
        nationalId: p?.nationalId || "",
        dateOfBirth: p?.dateOfBirth || new Date("2002-01-01"),
        placeOfBirth: p?.placeOfBirth || "",
        nationality: p?.nationality || "TR",
        gender: p?.gender || null,
        city: p?.city || null,
        addressLine1: p?.addressLine1 || null,
        emergencyContactName: p?.emergencyContactName || null,
        emergencyContactRelationship: p?.emergencyContactRelationship || null,
        emergencyContactPhone: p?.emergencyContactPhone || null,
        passportNumber: p?.passportNumber || null,
        passportIssueDate: p?.passportIssueDate || null,
        passportExpiry: p?.passportExpiry || null,
        universityName: p?.universityName || null,
        universityGpa: p?.universityGpa || null,
        fieldOfStudy: p?.fieldOfStudy || null,
      },
    });

    if (params.program === "WORK_AND_TRAVEL") {
      await tx.watDetail.create({
        data: {
          studentId: created.id,
          currentStage: "PRE_REGISTRATION",
          ds160Status: "NOT_STARTED",
        },
      });
    } else if (params.program === "LANGUAGE_SCHOOL") {
      await tx.languageDetail.create({
        data: { studentId: created.id },
      });
    } else if (params.program === "ACADEMY") {
      await tx.academyDetail.create({
        data: { studentId: created.id },
      });
    } else if (params.program === "SUMMER_CAMP") {
      await tx.summerCampDetail.create({
        data: { studentId: created.id },
      });
    } else if (params.program === "VISA_CONSULTING") {
      await tx.visaDetail.create({
        data: {
          studentId: created.id,
          visaType: "STUDENT",
          destinationCountry: "ABD",
        },
      });
    }

    await tx.activityLog.create({
      data: {
        studentId: created.id,
        actorId: advisor.id,
        actorName: advisor.fullName,
        actorRole: advisor.role,
        actionType: "PROGRAM_ENROLLED",
        title: `Yeni Program Kaydı Açıldı: ${label}`,
        description: `${sourceStudent.user.fullName} (${sourceStudent.user.email}) için ek program/dönem dosyası oluşturuldu.`,
      },
    });

    return created;
  });

  revalidatePath("/students");
  revalidatePath("/wat/students");
  revalidatePath("/academy/students");
  revalidatePath("/language/students");
  revalidatePath("/summer-camp/students");
  revalidatePath("/visa/students");
  revalidatePath(`/students/${params.sourceStudentId}`);
  revalidatePath(`/students/${newEnrollment.id}`);
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  return { success: true, newStudentId: newEnrollment.id };
}

// ── deleteStudent ─────────────────────────────────────────────────────────────

export async function deleteStudent(
  studentId: string,
): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return {
      success: false,
      error: "Öğrenci silme yetkisi yalnızca danışman ve yöneticilere aittir.",
    };
  }

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: {
      user: { select: { id: true, role: true } },
    },
  });

  if (!student) {
    return { success: false, error: "Öğrenci kaydı bulunamadı." };
  }

  if (!canStaffAccessStudent(staff, student)) {
    return {
      success: false,
      error: "Bu öğrenci kaydını silme yetkiniz bulunmamaktadır.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.student.delete({ where: { id: studentId } });

    if (student.leadId) {
      await tx.lead.updateMany({
        where: { id: student.leadId, status: "REGISTERED" },
        data: { status: "INTERESTED", convertedAt: null },
      });
    }

    if (student.user.role === "STUDENT") {
      const remaining = await tx.student.count({
        where: { userId: student.userId },
      });
      if (remaining === 0) {
        await tx.user.delete({ where: { id: student.userId } });
      }
    }
  });

  revalidatePath("/students");
  revalidatePath("/wat/students");
  revalidatePath("/academy/students");
  revalidatePath("/language/students");
  revalidatePath("/summer-camp/students");
  revalidatePath("/visa/students");
  revalidatePath("/leads");
  revalidatePath("/groups");
  revalidatePath("/accounting");
  revalidatePath("/dashboard");
  return { success: true };
}
