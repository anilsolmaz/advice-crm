// actions/crm/students.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { acquireTxLock } from "@/lib/prisma/advisoryLock";
import {
  requireStaff,
  isAdvisorOrAdmin,
  hasAccountingAccess,
  canStaffAccessStudent,
} from "@/lib/auth/session";
import { syncInstallmentToLedger } from "@/lib/accounting/ledgerSync";
import {
  getInstallmentPaidAmount,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils/currency";
import type { Currency, Prisma } from "@prisma/client";

export type StudentActionState =
  | { success: true }
  | { success: false; error: string };

function revalidateStudentPaths(studentId: string) {
  revalidatePath(`/students/${studentId}`);
  revalidatePath("/students");
  revalidatePath("/wat/students");
  revalidatePath("/academy/students");
  revalidatePath("/academy/v2");
  revalidatePath("/language/students");
  revalidatePath("/language/workspace");
  revalidatePath("/summer-camp");
  revalidatePath("/summer-camp/students");
  revalidatePath("/visa/students");
  revalidatePath("/groups");
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
}

function toOptionalDate(val: unknown): Date | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === "") return null;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
  const parsed = new Date(String(val));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toOptionalNumber(val: unknown): number | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === "") return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function toOptionalInt(val: unknown): number | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === "") return null;
  const num = parseInt(String(val), 10);
  return Number.isFinite(num) ? num : null;
}

// ── updateStudentProfile ──────────────────────────────────────────────────────

export async function updateStudentProfile(
  studentId: string,
  data: Prisma.StudentProfileUpdateInput,
): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "Bu işlem için danışman veya yönetici yetkisi gereklidir." };
  }

  const normalized: Prisma.StudentProfileUpdateInput = { ...data };
  if ("passportIssueDate" in normalized) {
    normalized.passportIssueDate = toOptionalDate(normalized.passportIssueDate);
  }
  if ("passportExpiry" in normalized) {
    normalized.passportExpiry = toOptionalDate(normalized.passportExpiry);
  }
  if ("dateOfBirth" in normalized) {
    const dob = toOptionalDate(normalized.dateOfBirth);
    if (dob) normalized.dateOfBirth = dob;
    else delete normalized.dateOfBirth;
  }
  if ("highSchoolGpa" in normalized) {
    normalized.highSchoolGpa = toOptionalNumber(normalized.highSchoolGpa);
  }
  if ("universityGpa" in normalized) {
    normalized.universityGpa = toOptionalNumber(normalized.universityGpa);
  }

  await prisma.studentProfile.upsert({
    where: { studentId },
    update: normalized,
    create: {
      studentId,
      nationalId: (normalized.nationalId as string) ?? "",
      dateOfBirth: (normalized.dateOfBirth as Date) ?? new Date(),
      placeOfBirth: (normalized.placeOfBirth as string) ?? "",
    },
  });

  revalidateStudentPaths(studentId);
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

  revalidateStudentPaths(studentId);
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

  const normalized: Prisma.AcademyDetailUpdateInput = { ...data };
  for (const key of [
    "ieltsOverall",
    "ieltsListening",
    "ieltsReading",
    "ieltsWriting",
    "ieltsSpeaking",
    "highSchoolGpa",
    "universityGpa",
  ] as const) {
    if (key in normalized) {
      (normalized as any)[key] = toOptionalNumber((normalized as any)[key]);
    }
  }
  for (const key of ["toeflTotal", "intakeYear"] as const) {
    if (key in normalized) {
      (normalized as any)[key] = toOptionalInt((normalized as any)[key]);
    }
  }

  const { id: _id, studentId: _sId, ...createData } = normalized as any;

  await prisma.academyDetail.upsert({
    where: { studentId },
    update: normalized,
    create: { studentId, ...createData },
  });

  revalidateStudentPaths(studentId);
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

// ── recordInstallmentCollection (Channel + Manual FX Partial Collection) ──────

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function recordInstallmentCollection(input: {
  installmentId: string;
  paymentMethod: "BANK_TRANSFER" | "CASH" | "CREDIT_CARD";
  accountId?: string | null;
  collectedCurrency: Currency;
  collectedAmount: number;
  exchangeRate?: number | null;
  notes?: string | null;
}): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!hasAccountingAccess(staff)) {
    return {
      success: false,
      error: "Taksit tahsilatı ve muhasebe işlemleri için muhasebe yetkisi gereklidir.",
    };
  }

  const collectedAmount = Number(input.collectedAmount);
  if (!Number.isFinite(collectedAmount) || collectedAmount <= 0) {
    return { success: false, error: "Tahsil edilen tutar 0'dan büyük olmalıdır." };
  }

  if (!["BANK_TRANSFER", "CASH", "CREDIT_CARD"].includes(input.paymentMethod)) {
    return { success: false, error: "Geçersiz ödeme kanalı (Banka / Nakit / Kart)." };
  }

  const channelLabel = PAYMENT_METHOD_LABELS[input.paymentMethod] || input.paymentMethod;

  const txResult = await prisma.$transaction(async (tx) => {
    await acquireTxLock(tx, `inst:${input.installmentId}`);

    const inst = await tx.installment.findUnique({
      where: { id: input.installmentId },
      include: {
        payment: {
          include: {
            installments: true,
            student: { include: { user: true } },
          },
        },
      },
    });

    if (!inst) {
      return { success: false as const, error: "Taksit kaydı bulunamadı." };
    }

    if (inst.isPaid) {
      return { success: false as const, error: "Bu taksit zaten tamamen tahsil edilmiş." };
    }

    const planCurrency = inst.currency;
    const isCrossCurrency = input.collectedCurrency !== planCurrency;
    let rateUsed = 1;
    let equivalentAmount = round2(collectedAmount);

    if (isCrossCurrency) {
      const rawRate = Number(input.exchangeRate);
      if (!Number.isFinite(rawRate) || rawRate <= 0) {
        return {
          success: false as const,
          error: "Farklı para birimiyle tahsilatta manuel döviz kuru zorunludur.",
        };
      }
      rateUsed = rawRate;
      if (planCurrency === "TRY" && input.collectedCurrency !== "TRY") {
        equivalentAmount = round2(collectedAmount * rawRate);
      } else {
        equivalentAmount = round2(collectedAmount / rawRate);
      }
    }

    if (equivalentAmount <= 0) {
      return {
        success: false as const,
        error: "Hesaplanan karşılık tutar 0'dan büyük olmalıdır.",
      };
    }

    const twentySecondsAgo = new Date(Date.now() - 20_000);
    const recentDup = await tx.accountingEntry.findFirst({
      where: {
        installmentId: inst.id,
        originalAmount: collectedAmount,
        originalCurrency: input.collectedCurrency,
        createdAt: { gte: twentySecondsAgo },
      },
      select: { id: true },
    });

    if (recentDup) {
      return {
        success: false as const,
        error: "Bu taksit için aynı tahsilat az önce işlendi (mükerrer işlem engellendi).",
      };
    }

    const prevPaid = getInstallmentPaidAmount(inst);
    const targetTotal = Number(inst.amount);
    const newPaidTotal = round2(prevPaid + equivalentAmount);
    const isNowFullyPaid = newPaidTotal >= targetTotal - 0.01;
    const fxSummary = isCrossCurrency
      ? ` (${collectedAmount.toLocaleString("tr-TR")} ${input.collectedCurrency} · Kur: ${rateUsed} → ${equivalentAmount.toLocaleString("tr-TR")} ${planCurrency})`
      : "";

    const nextNotes =
      input.notes && input.notes.trim()
        ? inst.notes === "Ön Kayıt Ücreti"
          ? `Ön Kayıt Ücreti · ${input.notes.trim()}`
          : input.notes.trim()
        : inst.notes;

    const updatedInst = await tx.installment.update({
      where: { id: inst.id },
      data: {
        paidAmount: newPaidTotal,
        isPaid: isNowFullyPaid,
        status: isNowFullyPaid ? "PAID" : "PARTIALLY_PAID",
        paidAt: new Date(),
        paymentMethod: input.paymentMethod,
        paidCurrency: input.collectedCurrency,
        paidOriginalAmt: collectedAmount,
        exchangeRate: rateUsed,
        paidAccountId: input.accountId || null,
        notes: nextNotes,
      },
      include: {
        payment: {
          include: {
            installments: true,
            student: { include: { user: true } },
          },
        },
      },
    });

    const allPaid = updatedInst.payment.installments.every((i) => i.isPaid);
    const totalPlanPaid = updatedInst.payment.installments.reduce(
      (sum, i) => sum + getInstallmentPaidAmount(i),
      0,
    );
    const anyPaid = totalPlanPaid > 0;
    const planCompleted =
      allPaid || totalPlanPaid >= Number(updatedInst.payment.totalAmount) - 0.01;

    await tx.payment.update({
      where: { id: updatedInst.paymentId },
      data: {
        status: planCompleted ? "PAID" : anyPaid ? "PARTIALLY_PAID" : "PENDING",
      },
    });

    const entry = await tx.accountingEntry.create({
      data: {
        studentId: updatedInst.payment.studentId,
        installmentId: updatedInst.id,
        advisorId: staff.id,
        type: "INCOME",
        category: "TUITION",
        amount: equivalentAmount,
        currency: planCurrency,
        originalAmount: collectedAmount,
        originalCurrency: input.collectedCurrency,
        exchangeRate: rateUsed,
        paymentMethod: input.paymentMethod,
        accountId: input.accountId || null,
        description: `${updatedInst.payment.description} - ${updatedInst.sequence}. Taksit Tahsilatı [${channelLabel}]${fxSummary}`,
        notes: input.notes?.trim() || null,
      },
    });

    await syncInstallmentToLedger(tx, {
      installmentId: updatedInst.id,
      referenceId: entry.id,
      studentId: updatedInst.payment.studentId,
      program: updatedInst.payment.student.program,
      amount: collectedAmount,
      currency: input.collectedCurrency,
      exchangeRate: rateUsed,
      accountId: input.accountId || null,
      paymentMethod: input.paymentMethod,
      description: `${updatedInst.payment.description} - ${updatedInst.sequence}. Taksit (${updatedInst.payment.student.user.fullName})${fxSummary}`,
      isPaid: true,
      actorId: staff.id,
    });

    await tx.activityLog.create({
      data: {
        studentId: updatedInst.payment.studentId,
        actorId: staff.id,
        actorName: staff.fullName,
        actorRole: staff.role,
        actionType: "INSTALLMENT_PAID",
        title: `${updatedInst.sequence}. Taksit Tahsilatı: ${collectedAmount.toLocaleString("tr-TR")} ${input.collectedCurrency} (${channelLabel})`,
        description: isCrossCurrency
          ? `Manuel Kur: ${rateUsed} · Düşülen Karşılık: ${equivalentAmount} ${planCurrency} (Taksit Toplam Ödenen: ${newPaidTotal}/${targetTotal} ${planCurrency})`
          : `Taksit Tutarı: ${equivalentAmount} ${planCurrency}`,
        metadata: {
          paymentId: updatedInst.paymentId,
          installmentId: updatedInst.id,
          sequence: updatedInst.sequence,
          amount: equivalentAmount,
          currency: planCurrency,
          collectedAmount,
          collectedCurrency: input.collectedCurrency,
          exchangeRate: rateUsed,
          paymentMethod: input.paymentMethod,
          accountId: input.accountId || null,
          newPaidTotal,
          targetTotal,
          notes: input.notes?.trim() || null,
        },
      },
    });

    return { success: true as const, updatedInst, fxSummary };
  });

  if (!txResult.success) {
    return { success: false, error: txResult.error };
  }

  const updated = txResult.updatedInst;
  const fxSummary = txResult.fxSummary;

  if (updated.payment?.student?.user) {
    const studentUser = updated.payment.student.user;
    const { sendNotification } = await import(
      "@/lib/notifications/notificationEngine"
    );
    await sendNotification({
      studentId: updated.payment.studentId,
      to: {
        name: studentUser.fullName,
        email: studentUser.email,
        phone: studentUser.phone || undefined,
      },
      subject: "Ödemeniz Onaylandı - Advice Yurtdışı Eğitim",
      content: `Sayın ${studentUser.fullName}, ${collectedAmount.toLocaleString("tr-TR")} ${input.collectedCurrency} (${channelLabel})${fxSummary} ödemeniz muhasebe tarafından onaylanmıştır.`,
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
  revalidatePath(`/students/${updated.payment.studentId}/makbuz`);
  revalidatePath("/odemelerim");
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  revalidatePath("/accounting");
  revalidatePath("/accounting/ledger");
  revalidatePath("/accounting/denetim");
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
    await acquireTxLock(tx, `inst:${installmentId}`);

    const currentInst = await tx.installment.findUnique({
      where: { id: installmentId },
    });
    if (!currentInst) {
      throw new Error("Taksit kaydı bulunamadı.");
    }
    if (currentInst.isPaid === isPaid) {
      return null;
    }

    const inst = await tx.installment.update({
      where: { id: installmentId },
      data: isPaid
        ? {
            isPaid: true,
            status: "PAID",
            paidAt: new Date(),
            paidAmount: currentInst.amount,
            paidCurrency: currentInst.currency,
            paidOriginalAmt: currentInst.amount,
            exchangeRate: 1,
          }
        : {
            isPaid: false,
            status: "PENDING",
            paidAt: null,
            paidAmount: null,
            paidCurrency: null,
            paidOriginalAmt: null,
            exchangeRate: null,
            paidAccountId: null,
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

    const allPaid = inst.payment.installments.every((i) => i.isPaid);
    const anyPaid = inst.payment.installments.some(
      (i) => getInstallmentPaidAmount(i) > 0,
    );

    await tx.payment.update({
      where: { id: inst.paymentId },
      data: {
        status: allPaid ? "PAID" : anyPaid ? "PARTIALLY_PAID" : "PENDING",
      },
    });

    let revertEntryIds: string[] = [];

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
            originalAmount: inst.amount,
            originalCurrency: inst.currency,
            exchangeRate: 1,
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
          metadata: {
            paymentId: inst.paymentId,
            installmentId: inst.id,
            sequence: inst.sequence,
            amount: Number(inst.amount),
            currency: inst.currency,
            paymentMethod: inst.paymentMethod || "BANK_TRANSFER",
          },
        },
      });
    } else {
      const existingEntries = await tx.accountingEntry.findMany({
        where: { installmentId: inst.id },
        select: { id: true },
      });
      revertEntryIds = existingEntries.map((e) => e.id);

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
          metadata: {
            paymentId: inst.paymentId,
            installmentId: inst.id,
            sequence: inst.sequence,
            amount: Number(inst.amount),
            currency: inst.currency,
            revertedEntryCount: revertEntryIds.length,
          },
        },
      });
    }

    await syncInstallmentToLedger(tx, {
      installmentId: inst.id,
      revertReferenceIds: revertEntryIds,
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

  if (!updated) {
    return { success: true };
  }

  if (isPaid && updated.payment?.student?.user) {
    const studentUser = updated.payment.student.user;
    const { sendNotification } = await import(
      "@/lib/notifications/notificationEngine"
    );
    await sendNotification({
      studentId: updated.payment.studentId,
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
  revalidatePath(`/students/${updated.payment.studentId}/makbuz`);
  revalidatePath("/odemelerim");
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  revalidatePath("/accounting");
  revalidatePath("/accounting/ledger");
  revalidatePath("/accounting/denetim");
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

  const normalized: Prisma.LanguageDetailUpdateInput = { ...data };
  for (const key of ["startDate", "endDate"] as const) {
    if (key in normalized) {
      (normalized as any)[key] = toOptionalDate((normalized as any)[key]);
    }
  }
  if ("weeksDuration" in normalized) {
    normalized.weeksDuration = toOptionalInt(normalized.weeksDuration);
  }

  const { id: _id, studentId: _sId, ...createData } = normalized as any;

  await prisma.languageDetail.upsert({
    where: { studentId },
    update: normalized,
    create: { studentId, ...createData },
  });

  revalidateStudentPaths(studentId);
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

  const normalized: Prisma.SummerCampDetailUpdateInput = { ...data };
  for (const key of ["startDate", "endDate", "visaAppointmentDate"] as const) {
    if (key in normalized) {
      (normalized as any)[key] = toOptionalDate((normalized as any)[key]);
    }
  }

  const { id: _id, studentId: _sId, ...createData } = normalized as any;

  await prisma.summerCampDetail.upsert({
    where: { studentId },
    update: normalized,
    create: { studentId, ...createData },
  });

  revalidateStudentPaths(studentId);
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

  const normalized: Prisma.VisaDetailUpdateInput = { ...data };
  for (const key of [
    "appointmentDate",
    "applicationDate",
    "visaDeadline",
    "decisionDate",
    "travelInsuranceExpiry",
  ] as const) {
    if (key in normalized) {
      (normalized as any)[key] = toOptionalDate((normalized as any)[key]);
    }
  }
  if ("destinationCountry" in normalized && typeof normalized.destinationCountry === "string") {
    normalized.destinationCountry = normalized.destinationCountry.trim();
  }

  const { id: _id, studentId: _sId, ...createData } = normalized as any;

  await prisma.visaDetail.upsert({
    where: { studentId },
    update: normalized,
    create: {
      studentId,
      ...createData,
      visaType: createData.visaType || "TOURIST",
      destinationCountry:
        typeof createData.destinationCountry === "string"
          ? createData.destinationCountry
          : "",
    },
  });

  revalidateStudentPaths(studentId);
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
  if (!isAdvisorOrAdmin(advisor) && !hasAccountingAccess(advisor)) {
    return {
      success: false,
      error: "Ödeme planı oluşturma için danışman veya muhasebe yetkisi gereklidir.",
    };
  }

  const student = await prisma.student.findUnique({
    where: { id: params.studentId },
    select: { id: true, program: true, advisorId: true },
  });
  if (!student) {
    return { success: false, error: "Öğrenci bulunamadı." };
  }
  if (!hasAccountingAccess(advisor) && !canStaffAccessStudent(advisor, student)) {
    return {
      success: false,
      error: "Bu öğrenci için ödeme planı oluşturma yetkiniz bulunmamaktadır.",
    };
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
    const isPaid = hasAccountingAccess(advisor) && Boolean(params.preRegistrationPaid);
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
  const planDesc = params.description || "Program Danışmanlık & Kayıt Bedeli";

  const planResult = await prisma.$transaction(async (tx) => {
    await acquireTxLock(tx, `plan:${params.studentId}`);
    const thirtySecondsAgo = new Date(Date.now() - 30_000);
    const recentPlan = await tx.payment.findFirst({
      where: {
        studentId: params.studentId,
        description: planDesc,
        totalAmount: total,
        currency: params.currency,
        createdAt: { gte: thirtySecondsAgo },
      },
      select: { id: true },
    });
    if (recentPlan) {
      return {
        success: false as const,
        error: "Aynı ödeme planı az önce oluşturuldu (mükerrer kayıt engellendi).",
      };
    }

    const createdPayment = await tx.payment.create({
      data: {
        studentId: params.studentId,
        description: planDesc,
        totalAmount: total,
        currency: params.currency,
        status: allPaid ? "PAID" : anyPaid ? "PARTIALLY_PAID" : "PENDING",
        dueDate: start,
        installments: {
          create: installmentsData,
        },
      },
    });

    await tx.activityLog.create({
      data: {
        studentId: params.studentId,
        actorId: advisor.id,
        actorName: advisor.fullName,
        actorRole: advisor.role,
        actionType: "PAYMENT_PLAN_CREATED",
        title: `Yeni Ödeme Planı Oluşturuldu: ${total} ${params.currency} (${installmentsData.length} Kalem)`,
        description: planDesc,
        metadata: {
          paymentId: createdPayment.id,
          amount: total,
          currency: params.currency,
          installmentCount: installmentsData.length,
          preRegistrationFee: preReg,
          preRegistrationPaid:
            hasAccountingAccess(advisor) && Boolean(params.preRegistrationPaid),
        },
      },
    });

    return { success: true as const };
  });

  if (!planResult.success) {
    return planResult;
  }

  revalidatePath(`/students/${params.studentId}`);
  revalidatePath("/odemelerim");
  revalidatePath("/accounting");
  revalidatePath("/accounting/denetim");
  return { success: true };
}

// ── updateStudentPaymentPlan (Advisor / Accounting edits payment plan) ────────

const VALID_PAYMENT_CURRENCIES = new Set<Currency>(["USD", "EUR", "GBP", "TRY"]);

export async function updateStudentPaymentPlan(params: {
  paymentId: string;
  description: string;
  currency: Currency;
  installments: Array<{
    id?: string;
    amount: number;
    dueDate: string;
    notes?: string | null;
  }>;
}): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff) && !hasAccountingAccess(staff)) {
    return {
      success: false,
      error: "Ödeme planı düzenleme için danışman veya muhasebe yetkisi gereklidir.",
    };
  }

  const target = await prisma.payment.findUnique({
    where: { id: params.paymentId },
    select: {
      id: true,
      studentId: true,
      student: { select: { id: true, program: true, advisorId: true } },
    },
  });
  if (!target) {
    return { success: false, error: "Ödeme planı bulunamadı." };
  }
  if (!hasAccountingAccess(staff) && !canStaffAccessStudent(staff, target.student)) {
    return {
      success: false,
      error: "Bu öğrencinin ödeme planını düzenleme yetkiniz bulunmamaktadır.",
    };
  }

  const cleanDesc = (params.description || "").trim();
  if (!cleanDesc) {
    return { success: false, error: "Ödeme planı açıklaması boş olamaz." };
  }
  if (!VALID_PAYMENT_CURRENCIES.has(params.currency)) {
    return { success: false, error: "Geçersiz para birimi." };
  }
  if (!Array.isArray(params.installments) || params.installments.length === 0) {
    return { success: false, error: "Ödeme planında en az 1 taksit bulunmalıdır." };
  }

  const txResult = await prisma.$transaction(async (tx) => {
    await acquireTxLock(tx, `plan:${target.studentId}`);

    const payment = await tx.payment.findUnique({
      where: { id: params.paymentId },
      include: {
        installments: { orderBy: { sequence: "asc" } },
      },
    });
    if (!payment) {
      return { success: false as const, error: "Ödeme planı bulunamadı." };
    }

    const hasAnyCollected = payment.installments.some(
      (inst) => inst.isPaid || getInstallmentPaidAmount(inst) > 0,
    );
    if (hasAnyCollected && params.currency !== payment.currency) {
      return {
        success: false as const,
        error: "Tahsilat yapılmış bir ödeme planının para birimi değiştirilemez.",
      };
    }

    const existingById = new Map(payment.installments.map((inst) => [inst.id, inst]));
    const submittedIds = new Set<string>();

    const operations: Array<
      | {
          kind: "existing_paid";
          id: string;
          sequence: number;
          amount: number;
          dueDate: Date;
          isPaid: true;
          paidAmount: number;
        }
      | {
          kind: "existing_partial";
          id: string;
          sequence: number;
          amount: number;
          dueDate: Date;
          notes: string | null;
          isPaid: boolean;
          paidAmount: number;
          paidAt: Date | null;
        }
      | {
          kind: "existing_unpaid";
          id: string;
          sequence: number;
          amount: number;
          dueDate: Date;
          notes: string | null;
          isPaid: false;
          paidAmount: 0;
        }
      | {
          kind: "create";
          sequence: number;
          amount: number;
          dueDate: Date;
          notes: string | null;
          isPaid: false;
          paidAmount: 0;
        }
    > = [];

    for (let idx = 0; idx < params.installments.length; idx++) {
      const item = params.installments[idx];
      const seq = idx + 1;
      const amt = round2(Number(item.amount));
      const parsedDate = item.dueDate ? new Date(item.dueDate) : new Date(NaN);
      const cleanNotes = item.notes?.trim() || null;

      if (item.id) {
        if (submittedIds.has(item.id)) {
          return { success: false as const, error: "Yinelenen taksit kaydı gönderildi." };
        }
        const ex = existingById.get(item.id);
        if (!ex) {
          return { success: false as const, error: "Geçersiz taksit kaydı." };
        }
        submittedIds.add(item.id);

        const exPaid = getInstallmentPaidAmount(ex);
        if (ex.isPaid) {
          if (!Number.isFinite(amt) || Math.abs(amt - Number(ex.amount)) > 0.01) {
            return {
              success: false as const,
              error: "Ödenmiş taksit tutarı değiştirilemez.",
            };
          }
          operations.push({
            kind: "existing_paid",
            id: ex.id,
            sequence: seq,
            amount: Number(ex.amount),
            dueDate: ex.dueDate,
            isPaid: true,
            paidAmount: exPaid,
          });
        } else if (exPaid > 0) {
          if (!Number.isFinite(amt) || amt < exPaid - 0.005) {
            return {
              success: false as const,
              error: `Kısmi ödenmiş taksit tutarı ödenen tutardan (${exPaid} ${params.currency}) düşük olamaz.`,
            };
          }
          if (Number.isNaN(parsedDate.getTime())) {
            return { success: false as const, error: "Geçerli bir vade tarihi giriniz." };
          }
          const becomesPaid = Math.abs(amt - exPaid) <= 0.01;
          operations.push({
            kind: "existing_partial",
            id: ex.id,
            sequence: seq,
            amount: amt,
            dueDate: parsedDate,
            notes: cleanNotes,
            isPaid: becomesPaid,
            paidAmount: exPaid,
            paidAt: ex.paidAt ?? null,
          });
        } else {
          if (!Number.isFinite(amt) || amt <= 0) {
            return { success: false as const, error: "Her taksit tutarı 0'dan büyük olmalıdır." };
          }
          if (Number.isNaN(parsedDate.getTime())) {
            return { success: false as const, error: "Geçerli bir vade tarihi giriniz." };
          }
          operations.push({
            kind: "existing_unpaid",
            id: ex.id,
            sequence: seq,
            amount: amt,
            dueDate: parsedDate,
            notes: cleanNotes,
            isPaid: false,
            paidAmount: 0,
          });
        }
      } else {
        if (!Number.isFinite(amt) || amt <= 0) {
          return { success: false as const, error: "Her taksit tutarı 0'dan büyük olmalıdır." };
        }
        if (Number.isNaN(parsedDate.getTime())) {
          return { success: false as const, error: "Geçerli bir vade tarihi giriniz." };
        }
        operations.push({
          kind: "create",
          sequence: seq,
          amount: amt,
          dueDate: parsedDate,
          notes: cleanNotes,
          isPaid: false,
          paidAmount: 0,
        });
      }
    }

    for (const ex of payment.installments) {
      if (!submittedIds.has(ex.id) && (ex.isPaid || getInstallmentPaidAmount(ex) > 0)) {
        return {
          success: false as const,
          error: "Ödenmiş veya kısmi tahsilat yapılmış taksitler silinemez.",
        };
      }
    }

    const toDeleteIds = payment.installments
      .filter((ex) => !submittedIds.has(ex.id))
      .map((ex) => ex.id);

    if (toDeleteIds.length > 0) {
      const entryCount = await tx.accountingEntry.count({
        where: { installmentId: { in: toDeleteIds } },
      });
      if (entryCount > 0) {
        return {
          success: false as const,
          error: "Muhasebe kaydı bulunan taksitler silinemez.",
        };
      }
      await tx.installment.deleteMany({
        where: {
          id: { in: toDeleteIds },
          paymentId: payment.id,
          isPaid: false,
        },
      });
    }

    for (const op of operations) {
      if (op.kind === "existing_paid") {
        const existingRow = existingById.get(op.id)!;
        if (existingRow.sequence !== op.sequence) {
          await tx.installment.update({
            where: { id: op.id },
            data: { sequence: op.sequence },
          });
        }
      } else if (op.kind === "existing_partial") {
        await tx.installment.update({
          where: { id: op.id },
          data: {
            sequence: op.sequence,
            amount: op.amount,
            dueDate: op.dueDate,
            notes: op.notes,
            isPaid: op.isPaid,
            status: op.isPaid ? "PAID" : "PENDING",
            paidAt: op.isPaid ? op.paidAt ?? new Date() : null,
          },
        });
      } else if (op.kind === "existing_unpaid") {
        await tx.installment.update({
          where: { id: op.id },
          data: {
            sequence: op.sequence,
            amount: op.amount,
            currency: params.currency,
            dueDate: op.dueDate,
            notes: op.notes,
          },
        });
      } else {
        await tx.installment.create({
          data: {
            paymentId: payment.id,
            sequence: op.sequence,
            amount: op.amount,
            currency: params.currency,
            dueDate: op.dueDate,
            isPaid: false,
            status: "PENDING",
            notes: op.notes || undefined,
          },
        });
      }
    }

    const newTotal = round2(operations.reduce((s, r) => s + r.amount, 0));
    const allPaid = operations.every((r) => r.isPaid);
    const anyPaid = operations.some((r) => r.isPaid || r.paidAmount > 0);
    const nextStatus = allPaid ? "PAID" : anyPaid ? "PARTIALLY_PAID" : "PENDING";
    const earliestDueDate = operations.reduce(
      (min, r) => (r.dueDate < min ? r.dueDate : min),
      operations[0].dueDate,
    );

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        description: cleanDesc,
        currency: params.currency,
        totalAmount: newTotal,
        status: nextStatus,
        dueDate: earliestDueDate,
      },
    });

    await tx.activityLog.create({
      data: {
        studentId: payment.studentId,
        actorId: staff.id,
        actorName: staff.fullName,
        actorRole: staff.role,
        actionType: "PAYMENT_PLAN_UPDATED",
        title: `Ödeme Planı Güncellendi: ${newTotal} ${params.currency} (${operations.length} Kalem)`,
        description: `${cleanDesc} (Önceki: ${Number(payment.totalAmount)} ${payment.currency})`,
        metadata: {
          paymentId: payment.id,
          amount: newTotal,
          currency: params.currency,
          previousTotal: Number(payment.totalAmount),
          previousCurrency: payment.currency,
          newTotal,
          installmentCount: operations.length,
          removedCount: toDeleteIds.length,
        },
      },
    });

    return { success: true as const };
  });

  if (!txResult.success) {
    return txResult;
  }

  revalidateStudentPaths(target.studentId);
  revalidatePath(`/students/${target.studentId}/makbuz`);
  revalidatePath("/odemelerim");
  revalidatePath("/accounting");
  revalidatePath("/accounting/ledger");
  revalidatePath("/accounting/denetim");
  return { success: true };
}

// ── deleteStudentPaymentPlan (Delete unpaid payment plan) ─────────────────────

export async function deleteStudentPaymentPlan(
  paymentId: string,
): Promise<StudentActionState> {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff) && !hasAccountingAccess(staff)) {
    return {
      success: false,
      error: "Ödeme planı silme için danışman veya muhasebe yetkisi gereklidir.",
    };
  }

  const target = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      studentId: true,
      student: { select: { id: true, program: true, advisorId: true } },
    },
  });
  if (!target) {
    return { success: false, error: "Ödeme planı bulunamadı." };
  }
  if (!hasAccountingAccess(staff) && !canStaffAccessStudent(staff, target.student)) {
    return {
      success: false,
      error: "Bu öğrencinin ödeme planını silme yetkiniz bulunmamaktadır.",
    };
  }

  const txResult = await prisma.$transaction(async (tx) => {
    await acquireTxLock(tx, `plan:${target.studentId}`);

    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: { installments: true },
    });
    if (!payment) {
      return { success: false as const, error: "Ödeme planı bulunamadı." };
    }

    const instIds = payment.installments.map((inst) => inst.id);
    const hasAnyCollected = payment.installments.some(
      (inst) => inst.isPaid || getInstallmentPaidAmount(inst) > 0,
    );
    const entryCount =
      instIds.length > 0
        ? await tx.accountingEntry.count({ where: { installmentId: { in: instIds } } })
        : 0;

    if (hasAnyCollected || entryCount > 0) {
      return {
        success: false as const,
        error:
          "Tahsilat yapılmış bir ödeme planı silinemez. Önce muhasebeden tahsilatların geri alınması gerekir.",
      };
    }

    await tx.payment.delete({ where: { id: payment.id } });

    await tx.activityLog.create({
      data: {
        studentId: payment.studentId,
        actorId: staff.id,
        actorName: staff.fullName,
        actorRole: staff.role,
        actionType: "PAYMENT_PLAN_DELETED",
        title: `Ödeme Planı Silindi: ${Number(payment.totalAmount)} ${payment.currency}`,
        description: payment.description,
        metadata: {
          paymentId: payment.id,
          amount: Number(payment.totalAmount),
          currency: payment.currency,
          installmentCount: payment.installments.length,
        },
      },
    });

    return { success: true as const };
  });

  if (!txResult.success) {
    return txResult;
  }

  revalidateStudentPaths(target.studentId);
  revalidatePath(`/students/${target.studentId}/makbuz`);
  revalidatePath("/odemelerim");
  revalidatePath("/accounting");
  revalidatePath("/accounting/ledger");
  revalidatePath("/accounting/denetim");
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

  const enrollResult = await prisma.$transaction(async (tx) => {
    await acquireTxLock(
      tx,
      `enroll:${params.sourceStudentId}:${params.program}:${params.termYear}`,
    );
    const thirtySecondsAgo = new Date(Date.now() - 30_000);
    const recentEnrollment = await tx.student.findFirst({
      where: {
        userId: sourceStudent.userId,
        program: params.program,
        termYear: Number(params.termYear) || new Date().getFullYear(),
        createdAt: { gte: thirtySecondsAgo },
      },
      select: { id: true },
    });
    if (recentEnrollment) {
      return {
        success: false as const,
        error: "Bu program kaydı az önce zaten oluşturuldu (mükerrer kayıt engellendi).",
      };
    }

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
          visaType: "TOURIST",
          destinationCountry: "",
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

    return { success: true as const, created };
  });

  if (!enrollResult.success) {
    return enrollResult;
  }
  const newEnrollment = enrollResult.created;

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
