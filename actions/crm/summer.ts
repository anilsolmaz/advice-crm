// actions/crm/summer.ts
"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/auth/session";
import { getJwtSecret } from "@/lib/auth/jwt";
import { encryptSensitive } from "@/lib/security/encryption";
import { logStudentActivity } from "@/lib/activity/activityLogger";
import { sendNotification } from "@/lib/notifications/notificationEngine";
import { UKVI_DOC_TYPES } from "@/lib/summer/constants";
import type { DocumentType } from "@prisma/client";

function revalidateSummer(studentId?: string) {
  revalidatePath("/summer-camp");
  revalidatePath("/summer-camp/students");
  revalidatePath("/groups");
  if (studentId) revalidatePath(`/students/${studentId}`);
}

// ── 1. Create School Group ───────────────────────────────────────────────────

export async function createSchoolGroup(input: {
  institutionName: string;
  city: string;
  institutionType: string;
  teacherName: string;
  teacherPhone: string;
  programId: string;
  includedAddonIds?: string[];
  capacity: number;
  freeRatioRule?: string;
  flightInfo?: string;
  visaDocDeadline?: string;
}) {
  await requireStaff();

  if (!input.institutionName.trim() || !input.programId) {
    return { success: false, error: "Kurum adı ve program zorunludur." };
  }

  const group = await prisma.schoolGroup.create({
    data: {
      institutionName: input.institutionName.trim(),
      city: input.city.trim() || "İstanbul",
      institutionType: input.institutionType || "Kolej",
      teacherName: input.teacherName.trim() || "—",
      teacherPhone: input.teacherPhone.trim() || "—",
      programId: input.programId,
      includedAddonIds: input.includedAddonIds || [],
      capacity: Math.max(1, Number(input.capacity) || 20),
      freeRatioRule: input.freeRatioRule?.trim() || "15 öğrenciye 1 ücretsiz refakatçi",
      flightInfo: input.flightInfo?.trim() || null,
      visaDocDeadline: input.visaDocDeadline ? new Date(input.visaDocDeadline) : null,
      paymentPlanTemplate: ["2026-11-15", "2027-01-15", "2027-03-15", "2027-05-15"],
    },
  });

  revalidateSummer();
  return { success: true, id: group.id };
}

// ── 2. Create Summer Registration (Group or Individual) ──────────────────────

export async function createSummerRegistration(input: {
  type: "GROUP" | "INDIVIDUAL";
  groupId?: string | null;
  programId?: string;
  selectedAddonIds?: string[];
  studentName: string;
  studentAge: number;
  studentGrade?: string;
  studentSchool?: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail?: string;
  installmentCount?: number;
}) {
  const staff = await requireStaff();

  if (!input.studentName.trim() || !input.guardianName.trim()) {
    return { success: false, error: "Öğrenci adı ve veli adı zorunludur." };
  }

  let programId = input.programId || "";
  let addonIds = input.selectedAddonIds || [];
  let schoolName = input.studentSchool?.trim() || "";
  let planDates: string[] = ["2026-11-15", "2027-01-15", "2027-03-15", "2027-05-15"];

  // Business Rule: In group registrations, program, group price & included addons come from group
  if (input.type === "GROUP" && input.groupId) {
    const group = await prisma.schoolGroup.findUnique({
      where: { id: input.groupId },
    });
    if (!group) return { success: false, error: "Seçilen okul grubu bulunamadı." };
    programId = group.programId;
    addonIds = group.includedAddonIds;
    schoolName = schoolName || group.institutionName;
    if (Array.isArray(group.paymentPlanTemplate) && group.paymentPlanTemplate.length > 0) {
      planDates = group.paymentPlanTemplate as string[];
    }
  }

  const program = await prisma.summerProgram.findUnique({
    where: { id: programId },
  });
  if (!program) return { success: false, error: "Program bulunamadı." };

  const addons =
    addonIds.length > 0
      ? await prisma.summerAddon.findMany({ where: { id: { in: addonIds } } })
      : [];

  const basePrice =
    input.type === "GROUP" && input.groupId
      ? Number(program.groupPrice)
      : Number(program.individualPrice);
  const addonsTotal = addons.reduce((s, a) => s + Number(a.price), 0);
  const totalAmount = Math.round((basePrice + addonsTotal) * 100) / 100;

  const slug = input.studentName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ".")
    .replace(/\.+/g, ".")
    .slice(0, 20);
  const studentEmail = `${slug}.${Date.now().toString().slice(-4)}@summer.advice.internal`;
  const passwordHash = await bcrypt.hash("Password123!", 10);
  const userId = crypto.randomUUID();

  const reg = await prisma.$transaction(async (tx) => {
    await tx.user.create({
      data: {
        id: userId,
        email: studentEmail,
        fullName: input.studentName.trim(),
        phone: input.guardianPhone.trim(),
        role: "STUDENT",
        passwordHash,
        isActive: true,
      },
    });

    const guardian = await tx.guardian.create({
      data: {
        fullName: input.guardianName.trim(),
        phone: input.guardianPhone.trim(),
        email: input.guardianEmail?.trim() || null,
        portalToken: crypto.randomBytes(16).toString("hex"),
        portalTokenExpiresAt: new Date("2028-01-01"),
      },
    });

    const student = await tx.student.create({
      data: {
        userId,
        advisorId: staff.id,
        program: "SUMMER_CAMP",
        termYear: program.startDate.getFullYear(),
        groupName: schoolName || "Bireysel",
        enrollmentLabel: `${program.name}`,
        isActive: true,
      },
    });

    await tx.studentProfile.create({
      data: {
        studentId: student.id,
        nationalId: "",
        dateOfBirth: new Date(`${new Date().getFullYear() - (input.studentAge || 14)}-06-01`),
        placeOfBirth: "",
        emergencyContactName: input.guardianName.trim(),
        emergencyContactPhone: input.guardianPhone.trim(),
      },
    });

    const createdReg = await tx.summerRegistration.create({
      data: {
        studentId: student.id,
        guardianId: guardian.id,
        type: input.type,
        groupId: input.type === "GROUP" ? input.groupId || null : null,
        programId: program.id,
        selectedAddonIds: addonIds,
        studentAge: input.studentAge || 14,
        studentGrade: input.studentGrade || `${Math.min(12, Math.max(5, (input.studentAge || 14) - 5))}. sınıf`,
        studentSchool: schoolName || "Bireysel",
        totalAmount,
        currency: program.currency,
      },
    });

    await tx.contract.create({
      data: {
        studentId: student.id,
        program: "SUMMER_CAMP",
        title: `${input.studentName.trim()} — ${program.name} Katılım Sözleşmesi`,
        provider: "PANDADOC",
        status: "NOT_SENT",
      },
    });

    const instCount = input.installmentCount || planDates.length;
    const datesToUse = Array.from({ length: instCount }).map((_, idx) => {
      if (planDates[idx]) return new Date(planDates[idx]);
      const d = new Date();
      d.setMonth(d.getMonth() + idx + 1);
      return d;
    });
    const baseInst = Math.floor(totalAmount / datesToUse.length / 10) * 10;

    await tx.payment.create({
      data: {
        studentId: student.id,
        description: `${program.name} (${schoolName || "Bireysel"})`,
        totalAmount,
        currency: program.currency,
        status: "PENDING",
        installments: {
          create: datesToUse.map((dueDate, idx) => ({
            sequence: idx + 1,
            amount:
              idx === datesToUse.length - 1
                ? Math.round((totalAmount - baseInst * (datesToUse.length - 1)) * 100) / 100
                : baseInst,
            currency: program.currency,
            dueDate,
            isPaid: false,
            status: dueDate < new Date() ? "OVERDUE" : "PENDING",
          })),
        },
      },
    });

    await tx.activityLog.create({
      data: {
        studentId: student.id,
        actorId: staff.id,
        actorName: staff.fullName,
        actorRole: staff.role,
        actionType: "SUMMER_REG_CREATED",
        title: "Yeni Yaz Okulu kaydı oluşturuldu",
        description: `${program.name} · ${totalAmount} ${program.currency}`,
      },
    });

    return createdReg;
  });

  revalidateSummer();
  return { success: true, id: reg.id };
}

// ── 3. Update Addons (Business Rule: reflects diff into last unpaid installment)

export async function updateSummerRegistrationAddons(
  registrationId: string,
  addonIds: string[],
) {
  const staff = await requireStaff();

  const reg = await prisma.summerRegistration.findUnique({
    where: { id: registrationId },
    include: {
      program: true,
      student: {
        include: {
          payments: { include: { installments: { orderBy: { sequence: "asc" } } } },
        },
      },
    },
  });
  if (!reg) return { success: false, error: "Kayıt bulunamadı." };

  const addons =
    addonIds.length > 0
      ? await prisma.summerAddon.findMany({ where: { id: { in: addonIds } } })
      : [];
  const basePrice =
    reg.type === "GROUP" && reg.groupId
      ? Number(reg.program.groupPrice)
      : Number(reg.program.individualPrice);
  const newTotal =
    Math.round((basePrice + addons.reduce((s, a) => s + Number(a.price), 0)) * 100) / 100;
  const diff = Math.round((newTotal - Number(reg.totalAmount)) * 100) / 100;

  const payment = reg.student.payments[0];
  const unpaid = payment?.installments.filter((i) => !i.isPaid) || [];

  if (diff !== 0 && unpaid.length === 0) {
    return {
      success: false,
      error:
        "Ödenmemiş taksit kalmadığı için ek gezi farkı otomatik yansıtılamadı. Yeni ödeme planı oluşturmanız gerekir.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.summerRegistration.update({
      where: { id: reg.id },
      data: {
        selectedAddonIds: addonIds,
        totalAmount: newTotal,
      },
    });

    if (payment && unpaid.length > 0 && diff !== 0) {
      const lastUnpaid = unpaid[unpaid.length - 1];
      const nextAmt = Math.max(0, Math.round((Number(lastUnpaid.amount) + diff) * 100) / 100);
      await tx.installment.update({
        where: { id: lastUnpaid.id },
        data: { amount: nextAmt },
      });
      await tx.payment.update({
        where: { id: payment.id },
        data: { totalAmount: newTotal },
      });
    }

    await tx.activityLog.create({
      data: {
        studentId: reg.studentId,
        actorId: staff.id,
        actorName: staff.fullName,
        actorRole: staff.role,
        actionType: "PAYMENT_PLAN_CREATED",
        title: `Ek geziler güncellendi (${diff >= 0 ? "+" : ""}${diff} ${reg.currency})`,
        description: `Fark son ödenmemiş taksite yansıtıldı. Yeni toplam: ${newTotal} ${reg.currency}`,
      },
    });
  });

  revalidateSummer(reg.studentId);
  return { success: true };
}

// ── 4. Confirm / Take Installment Payment ────────────────────────────────────

export async function confirmSummerInstallment(
  installmentId: string,
  paymentMethod = "Havale/EFT",
) {
  const staff = await requireStaff();

  const inst = await prisma.installment.findUnique({
    where: { id: installmentId },
    include: { payment: { include: { installments: true } } },
  });
  if (!inst) return { success: false, error: "Taksit bulunamadı." };

  await prisma.$transaction(async (tx) => {
    await tx.installment.update({
      where: { id: inst.id },
      data: {
        isPaid: true,
        status: "PAID",
        paidAt: new Date(),
        paidAmount: inst.amount,
        paymentMethod,
      },
    });

    const allPaid = inst.payment.installments.every(
      (i) => i.id === inst.id || i.isPaid,
    );
    await tx.payment.update({
      where: { id: inst.paymentId },
      data: { status: allPaid ? "PAID" : "PARTIALLY_PAID" },
    });

    await tx.accountingEntry.create({
      data: {
        studentId: inst.payment.studentId,
        type: "INCOME",
        category: "TUITION",
        amount: inst.amount,
        currency: inst.currency,
        paymentMethod,
        description: `${inst.payment.description} — ${inst.sequence}. Taksit Tahsilatı`,
      },
    });

    await tx.activityLog.create({
      data: {
        studentId: inst.payment.studentId,
        actorId: staff.id,
        actorName: staff.fullName,
        actorRole: staff.role,
        actionType: "INSTALLMENT_PAID",
        title: `${inst.sequence}. taksit onaylandı (${Number(inst.amount)} ${inst.currency})`,
        description: `Yöntem: ${paymentMethod}`,
        metadata: {
          paymentId: inst.paymentId,
          installmentId: inst.id,
          sequence: inst.sequence,
          amount: Number(inst.amount),
          currency: inst.currency,
          paymentMethod,
        },
      },
    });
  });

  revalidateSummer(inst.payment.studentId);
  revalidatePath("/accounting/denetim");
  return { success: true };
}

// ── 5. Review Summer Document + UKVI Upload Flag (Enforced Rules) ────────────

export async function reviewSummerDocument(
  documentId: string,
  decision: "APPROVED" | "REVISION_REQUESTED",
  rejectionReason?: string,
) {
  const staff = await requireStaff();
  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc) return { success: false, error: "Evrak bulunamadı." };

  // Business Rule: rejecting a document automatically clears uploadedToUkvi
  await prisma.document.update({
    where: { id: doc.id },
    data: {
      verificationStatus: decision,
      rejectionReason:
        decision === "REVISION_REQUESTED"
          ? rejectionReason || "Görüntü okunaksız, yeniden yükleyin"
          : null,
      ...(decision === "REVISION_REQUESTED"
        ? { uploadedToUkvi: false, ukviUploadedAt: null, ukviUploadedById: null }
        : {}),
    },
  });

  await logStudentActivity({
    studentId: doc.studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: decision === "APPROVED" ? "DOCUMENT_APPROVED" : "DOCUMENT_REVISION",
    title:
      decision === "APPROVED"
        ? `Evrak onaylandı: ${doc.type}`
        : `Evrak reddedildi: ${doc.type}`,
    description: rejectionReason || doc.fileName,
  });

  revalidateSummer(doc.studentId);
  return { success: true };
}

export async function toggleDocumentUkvi(documentId: string, uploaded: boolean) {
  const staff = await requireStaff();
  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc) return { success: false, error: "Evrak bulunamadı." };

  // Business Rule: Only APPROVED documents can be marked uploadedToUkvi
  if (uploaded && doc.verificationStatus !== "APPROVED") {
    return {
      success: false,
      error: "Sadece 'Onaylandı' durumundaki evraklar UKVI'ye yüklendi olarak işaretlenebilir.",
    };
  }
  if (!UKVI_DOC_TYPES.includes(doc.type)) {
    return { success: false, error: "Bu evrak türü UKVI vize yükleme listesinde değil." };
  }

  await prisma.document.update({
    where: { id: doc.id },
    data: {
      uploadedToUkvi: uploaded,
      ukviUploadedAt: uploaded ? new Date() : null,
      ukviUploadedById: uploaded ? staff.id : null,
    },
  });

  await logStudentActivity({
    studentId: doc.studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "UKVI_UPDATED",
    title: uploaded
      ? `UKVI'ye yüklendi işaretlendi: ${doc.type}`
      : `UKVI yükleme işareti kaldırıldı: ${doc.type}`,
  });

  revalidateSummer(doc.studentId);
  return { success: true };
}

export async function uploadSummerDocumentByTeam(params: {
  studentId: string;
  docType: DocumentType;
  fileName: string;
  fileUrl: string;
}) {
  const staff = await requireStaff();

  const existing = await prisma.document.findFirst({
    where: { studentId: params.studentId, type: params.docType },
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
      },
    });
  } else {
    await prisma.document.create({
      data: {
        studentId: params.studentId,
        type: params.docType,
        fileName: params.fileName,
        fileUrl: params.fileUrl,
        verificationStatus: "APPROVED",
        uploadedByStudent: false,
      },
    });
  }

  await logStudentActivity({
    studentId: params.studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "DOCUMENT_UPLOADED",
    title: `Ekip evrak yükledi & onayladı: ${params.docType}`,
    description: params.fileName,
  });

  revalidateSummer(params.studentId);
  return { success: true };
}

// ── 6. Save UKVI Card & Application Form ─────────────────────────────────────

export async function updateSummerUkvi(
  registrationId: string,
  input: {
    ukviLink?: string;
    ukviGwf?: string;
    ukviStatus: string;
    ukviAppointmentDate?: string;
    ukviNote?: string;
  },
) {
  const staff = await requireStaff();
  const reg = await prisma.summerRegistration.update({
    where: { id: registrationId },
    data: {
      ukviLink: input.ukviLink?.trim() || null,
      ukviGwf: input.ukviGwf?.trim() || null,
      ukviStatus: input.ukviStatus,
      ukviAppointmentDate: input.ukviAppointmentDate
        ? new Date(input.ukviAppointmentDate)
        : null,
      ukviNote: input.ukviNote?.trim() || null,
    },
  });

  await logStudentActivity({
    studentId: reg.studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "UKVI_UPDATED",
    title: `UKVI durumu güncellendi: ${input.ukviStatus}`,
    description: input.ukviGwf ? `GWF: ${input.ukviGwf}` : undefined,
  });

  revalidateSummer(reg.studentId);
  return { success: true };
}

export async function saveSummerApplicationForm(params: {
  registrationId: string;
  data: Record<string, string>;
  submittedBy?: string;
  portalToken?: string;
}) {
  const reg = await prisma.summerRegistration.findUnique({
    where: { id: params.registrationId },
    include: { guardian: true },
  });
  if (!reg) return { success: false, error: "Kayıt bulunamadı." };

  let actorName = params.submittedBy || reg.guardian?.fullName || "Veli";
  let actorId: string | null = null;
  if (!params.portalToken || params.portalToken !== reg.guardian?.portalToken) {
    const staff = await requireStaff();
    actorName = staff.fullName;
    actorId = staff.id;
  }

  const d = params.data;
  const existingSub = await prisma.formSubmission.findFirst({
    where: { summerRegistrationId: reg.id },
  });

  if (existingSub) {
    await prisma.formSubmission.update({
      where: { id: existingSub.id },
      data: {
        data: d as any,
        status: "SUBMITTED",
        submittedAt: new Date(),
        submittedBy: actorName,
      },
    });
  } else {
    await prisma.formSubmission.create({
      data: {
        studentId: reg.studentId,
        summerRegistrationId: reg.id,
        data: d as any,
        status: "SUBMITTED",
        submittedAt: new Date(),
        submittedBy: actorName,
      },
    });
  }

  // Encrypt sensitive PII (TC & Passport) into StudentProfile
  await prisma.studentProfile.upsert({
    where: { studentId: reg.studentId },
    update: {
      ...(d.tc ? { nationalId: encryptSensitive(d.tc) } : {}),
      ...(d.pno ? { passportNumber: encryptSensitive(d.pno) } : {}),
      ...(d.dtarih ? { dateOfBirth: new Date(d.dtarih) } : {}),
      ...(d.dyeri ? { placeOfBirth: d.dyeri } : {}),
      ...(d.cinsiyet ? { gender: d.cinsiyet } : {}),
      ...(d.il ? { city: d.il } : {}),
      ...(d.ilce ? { district: d.ilce } : {}),
      ...(d.adres ? { addressLine1: d.adres } : {}),
      ...(d.pver ? { passportIssueDate: new Date(d.pver) } : {}),
      ...(d.pbit ? { passportExpiry: new Date(d.pbit) } : {}),
    },
    create: {
      studentId: reg.studentId,
      nationalId: d.tc ? encryptSensitive(d.tc) : "",
      passportNumber: d.pno ? encryptSensitive(d.pno) : null,
      dateOfBirth: d.dtarih ? new Date(d.dtarih) : new Date("2012-01-01"),
      placeOfBirth: d.dyeri || "",
      gender: d.cinsiyet || null,
      city: d.il || null,
      addressLine1: d.adres || null,
    },
  });

  await prisma.summerRegistration.update({
    where: { id: reg.id },
    data: {
      shirtSize: d.beden || reg.shirtSize,
      healthNotes:
        d.saglik === "Var" ? d.saglikAck || "Var" : d.saglik || reg.healthNotes,
    },
  });

  await logStudentActivity({
    studentId: reg.studentId,
    actorId,
    actorName,
    actionType: "FORM_SUBMITTED",
    title: "Başvuru & vize formu kaydedildi",
  });

  revalidateSummer(reg.studentId);
  if (reg.guardian?.portalToken) {
    revalidatePath(`/veli-portali/${reg.guardian.portalToken}`);
  }
  return { success: true };
}

// ── 7. Send Contract / Bulk Send Contracts ───────────────────────────────────

export async function sendSummerContract(registrationId: string) {
  const staff = await requireStaff();
  const reg = await prisma.summerRegistration.findUnique({
    where: { id: registrationId },
    include: {
      guardian: true,
      student: { include: { contracts: { orderBy: { createdAt: "desc" } } } },
    },
  });
  if (!reg) return { success: false, error: "Kayıt bulunamadı." };

  const existing = reg.student.contracts[0];
  if (existing) {
    await prisma.contract.update({
      where: { id: existing.id },
      data: {
        status: existing.status === "SIGNED" ? "SIGNED" : "PENDING_SIGNATURE",
        sentAt: new Date(),
      },
    });
  } else {
    await prisma.contract.create({
      data: {
        studentId: reg.studentId,
        program: "SUMMER_CAMP",
        title: "Yaz Okulu Katılım Sözleşmesi",
        provider: "PANDADOC",
        status: "PENDING_SIGNATURE",
        sentAt: new Date(),
      },
    });
  }

  await logStudentActivity({
    studentId: reg.studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "CONTRACT_SENT",
    title: "Veli sözleşme imza bağlantısı gönderildi",
  });

  revalidateSummer(reg.studentId);
  return { success: true };
}

export async function bulkSendSummerContracts(groupId?: string | null) {
  const staff = await requireStaff();
  const regs = await prisma.summerRegistration.findMany({
    where: groupId ? { groupId } : {},
    include: { student: { include: { contracts: true } } },
  });

  let sentCount = 0;
  for (const r of regs) {
    const c = r.student.contracts[0];
    if (!c || c.status !== "SIGNED") {
      if (c) {
        await prisma.contract.update({
          where: { id: c.id },
          data: { status: "PENDING_SIGNATURE", sentAt: new Date() },
        });
      } else {
        await prisma.contract.create({
          data: {
            studentId: r.studentId,
            program: "SUMMER_CAMP",
            title: "Yaz Okulu Katılım Sözleşmesi",
            provider: "PANDADOC",
            status: "PENDING_SIGNATURE",
            sentAt: new Date(),
          },
        });
      }
      sentCount++;
    }
  }

  revalidateSummer();
  return { success: true, sentCount, by: staff.fullName };
}

// ── 8. Parent Portal Public Token Actions (No SMS OTP yet per user note #2) ──

export async function signSummerContractByParent(params: {
  portalToken: string;
  registrationId: string;
  signerName: string;
  kvkkAccepted: boolean;
  photoConsentAccepted: boolean;
}) {
  const reg = await prisma.summerRegistration.findUnique({
    where: { id: params.registrationId },
    include: { guardian: true, student: { include: { contracts: true } } },
  });
  if (!reg || reg.guardian?.portalToken !== params.portalToken) {
    return { success: false, error: "Geçersiz veli portalı bağlantısı." };
  }
  if (!params.signerName.trim() || !params.kvkkAccepted) {
    return { success: false, error: "Ad soyad ve KVKK onayı zorunludur." };
  }

  const existing = reg.student.contracts[0];
  await prisma.$transaction(async (tx) => {
    if (existing) {
      await tx.contract.update({
        where: { id: existing.id },
        data: {
          status: "SIGNED",
          signedAt: new Date(),
          signedByName: params.signerName.trim(),
          kvkkAccepted: params.kvkkAccepted,
          photoConsentAccepted: params.photoConsentAccepted,
        },
      });
    } else {
      await tx.contract.create({
        data: {
          studentId: reg.studentId,
          program: "SUMMER_CAMP",
          title: "Yaz Okulu Katılım Sözleşmesi",
          provider: "INTERNAL",
          status: "SIGNED",
          sentAt: new Date(),
          signedAt: new Date(),
          signedByName: params.signerName.trim(),
          kvkkAccepted: params.kvkkAccepted,
          photoConsentAccepted: params.photoConsentAccepted,
        },
      });
    }

    await tx.summerRegistration.update({
      where: { id: reg.id },
      data: {
        kvkkAccepted: params.kvkkAccepted,
        photoConsentAccepted: params.photoConsentAccepted,
      },
    });

    await tx.activityLog.create({
      data: {
        studentId: reg.studentId,
        actorName: params.signerName.trim(),
        actionType: "CONTRACT_SIGNED",
        title: "Sözleşme veli tarafından imzalandı",
        description: `KVKK Onaylı · Fotoğraf İzni: ${params.photoConsentAccepted ? "Evet" : "Hayır"}`,
      },
    });
  });

  revalidateSummer(reg.studentId);
  revalidatePath(`/veli-portali/${params.portalToken}`);
  return { success: true };
}

export async function notifyPaymentByParent(params: {
  portalToken: string;
  installmentId: string;
}) {
  const inst = await prisma.installment.findUnique({
    where: { id: params.installmentId },
    include: {
      payment: {
        include: {
          student: {
            include: {
              summerRegistration: { include: { guardian: true } },
            },
          },
        },
      },
    },
  });
  const guardian = inst?.payment.student.summerRegistration?.guardian;
  if (!inst || guardian?.portalToken !== params.portalToken) {
    return { success: false, error: "Geçersiz veli portalı bağlantısı." };
  }

  await prisma.installment.update({
    where: { id: inst.id },
    data: {
      status: "NOTIFIED",
      notifiedAt: new Date(),
      notifiedBy: guardian.fullName,
    },
  });

  await logStudentActivity({
    studentId: inst.payment.studentId,
    actorName: guardian.fullName,
    actionType: "PAYMENT_PROOF_UPLOADED",
    title: `Veli ${inst.sequence}. taksit ödemesini bildirdi (${Number(inst.amount)} ${inst.currency})`,
    metadata: {
      installmentId: inst.id,
      sequence: inst.sequence,
      amount: Number(inst.amount),
      currency: inst.currency,
      guardianName: guardian.fullName,
    },
  });

  revalidateSummer(inst.payment.studentId);
  revalidatePath(`/veli-portali/${params.portalToken}`);
  return { success: true };
}

export async function uploadSummerDocumentByParent(params: {
  portalToken: string;
  registrationId: string;
  docType: DocumentType;
  fileName: string;
  fileUrl: string;
}) {
  const reg = await prisma.summerRegistration.findUnique({
    where: { id: params.registrationId },
    include: { guardian: true },
  });
  if (!reg || reg.guardian?.portalToken !== params.portalToken) {
    return { success: false, error: "Geçersiz veli portalı bağlantısı." };
  }

  const existing = await prisma.document.findFirst({
    where: { studentId: reg.studentId, type: params.docType },
  });

  if (existing) {
    await prisma.document.update({
      where: { id: existing.id },
      data: {
        fileName: params.fileName,
        fileUrl: params.fileUrl,
        verificationStatus: "PENDING",
        rejectionReason: null,
        uploadedByStudent: true,
        uploadedToUkvi: false,
      },
    });
  } else {
    await prisma.document.create({
      data: {
        studentId: reg.studentId,
        type: params.docType,
        fileName: params.fileName,
        fileUrl: params.fileUrl,
        verificationStatus: "PENDING",
        uploadedByStudent: true,
      },
    });
  }

  await logStudentActivity({
    studentId: reg.studentId,
    actorName: reg.guardian.fullName,
    actionType: "DOCUMENT_UPLOADED",
    title: `Veli evrak yükledi: ${params.docType}`,
    description: params.fileName,
  });

  revalidateSummer(reg.studentId);
  revalidatePath(`/veli-portali/${params.portalToken}`);
  return { success: true };
}

// ── 9. KVKK PII Access Audit Log ─────────────────────────────────────────────

export async function logSensitivePiiCopy(studentId: string, fieldName: string) {
  const staff = await requireStaff();
  await logStudentActivity({
    studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "PII_VIEWED",
    title: `Hassas veri görüntülendi / kopyalandı: ${fieldName}`,
  });
  return { success: true };
}

// ── 10. Parent Portal SMS OTP Verification ───────────────────────────────────

function maskPhone(phone: string): string {
  const clean = phone.replace(/\s+/g, "");
  if (clean.length <= 4) return "****";
  return `${clean.slice(0, 3)}****${clean.slice(-2)}`;
}

export async function requestParentPortalOtp(portalToken: string): Promise<{
  success: boolean;
  maskedPhone?: string;
  simulated?: boolean;
  error?: string;
}> {
  const guardian = await prisma.guardian.findUnique({
    where: { portalToken },
    select: { id: true, fullName: true, phone: true },
  });
  if (!guardian || !guardian.phone) {
    return { success: false, error: "Veli telefon kaydı bulunamadı." };
  }

  const code = crypto.randomInt(100000, 1000000).toString();
  const hash = crypto
    .createHash("sha256")
    .update(`${portalToken}:${code}`)
    .digest("hex");

  await prisma.guardian.update({
    where: { id: guardian.id },
    data: {
      portalOtpHash: hash,
      portalOtpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
  });

  const results = await sendNotification({
    to: { name: guardian.fullName, phone: guardian.phone },
    content: `Advice Veli Portali dogrulama kodunuz: ${code} (10 dakika gecerlidir).`,
    channel: "SMS",
  });

  const smsRes = results.find((r) => r.channel === "SMS");
  if (smsRes && !smsRes.success) {
    return { success: false, error: smsRes.error || "Doğrulama SMS'i gönderilemedi." };
  }

  return {
    success: true,
    maskedPhone: maskPhone(guardian.phone),
    simulated: Boolean(smsRes?.simulated),
  };
}

export async function verifyParentPortalOtp(
  portalToken: string,
  code: string,
): Promise<{ success: boolean; error?: string }> {
  const cleanCode = (code || "").trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    return { success: false, error: "Lütfen 6 haneli doğrulama kodunu girin." };
  }

  const guardian = await prisma.guardian.findUnique({
    where: { portalToken },
    select: { id: true, portalOtpHash: true, portalOtpExpiresAt: true },
  });
  if (
    !guardian ||
    !guardian.portalOtpHash ||
    !guardian.portalOtpExpiresAt ||
    guardian.portalOtpExpiresAt.getTime() < Date.now()
  ) {
    return { success: false, error: "Doğrulama kodu geçersiz veya süresi dolmuş." };
  }

  const expectedBuf = Buffer.from(guardian.portalOtpHash, "hex");
  const candidateHash = crypto
    .createHash("sha256")
    .update(`${portalToken}:${cleanCode}`)
    .digest("hex");
  const actualBuf = Buffer.from(candidateHash, "hex");

  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return { success: false, error: "Girdiğiniz doğrulama kodu hatalı." };
  }

  await prisma.guardian.update({
    where: { id: guardian.id },
    data: { portalOtpHash: null, portalOtpExpiresAt: null },
  });

  const sessionSig = crypto
    .createHmac("sha256", getJwtSecret())
    .update(portalToken)
    .digest("hex");

  cookies().set("parent_otp_ok", sessionSig, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    maxAge: 60 * 60 * 24,
    path: "/",
  });

  return { success: true };
}
