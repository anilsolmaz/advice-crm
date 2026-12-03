// actions/crm/templates.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireAdmin, isAdvisorOrAdmin } from "@/lib/auth/session";
import { sendTemplatedEmail } from "@/lib/notifications/emailTemplates";
import { logStudentActivity } from "@/lib/activity/activityLogger";
import { DOCUMENT_TYPE_LABELS, PROGRAM_LABELS } from "@/types/crm";
import type { DocumentType } from "@prisma/client";

const PORTAL_URL =
  process.env.NEXT_PUBLIC_APP_URL
    ? `${process.env.NEXT_PUBLIC_APP_URL}/login`
    : "https://portal.adviceyed.com/login";

export async function updateEmailTemplate(input: {
  id: string;
  name: string;
  subject: string;
  body: string;
  isActive: boolean;
}) {
  const admin = await requireAdmin();

  if (!input.subject.trim() || !input.body.trim()) {
    return { success: false, error: "Konu ve e-posta içeriği boş bırakılamaz." };
  }

  await prisma.emailTemplate.update({
    where: { id: input.id },
    data: {
      name: input.name.trim(),
      subject: input.subject.trim(),
      body: input.body,
      isActive: input.isActive,
      updatedById: admin.id,
    },
  });

  revalidatePath("/settings/templates");
  return { success: true };
}

export async function createEmailTemplate(input: {
  key: string;
  name: string;
  description?: string;
  subject: string;
  body: string;
  variables?: string[];
}) {
  const admin = await requireAdmin();
  const slugKey = input.key
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, "_");

  if (!slugKey || !input.name.trim() || !input.subject.trim()) {
    return { success: false, error: "Şablon kodu, adı ve konu zorunludur." };
  }

  try {
    await prisma.emailTemplate.create({
      data: {
        key: slugKey,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        subject: input.subject.trim(),
        body: input.body,
        variables: input.variables ?? ["fullName", "advisorName", "portalUrl"],
        updatedById: admin.id,
      },
    });
    revalidatePath("/settings/templates");
    return { success: true };
  } catch {
    return { success: false, error: "Bu şablon anahtarı zaten mevcut." };
  }
}

/**
 * Inspects a student's profile & WAT detail and sends a one-click email listing
 * every missing required field so the student can complete them in the portal.
 */
export async function sendMissingProfileEmail(
  studentId: string,
  customNote?: string,
) {
  const staff = await requireStaff();

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { user: true, profile: true, watDetail: true },
  });

  if (!student) return { success: false, error: "Öğrenci bulunamadı." };

  const p = student.profile;
  const w = student.watDetail;
  const missing: string[] = [];

  if (!p?.nationalId) missing.push("• TC Kimlik Numarası");
  if (!p?.dateOfBirth) missing.push("• Doğum Tarihi");
  if (!p?.placeOfBirth) missing.push("• Doğum Yeri");
  if (!p?.gender) missing.push("• Cinsiyet");
  if (!p?.passportNumber) missing.push("• Pasaport Numarası");
  if (!p?.passportExpiry) missing.push("• Pasaport Geçerlilik Tarihi");
  if (!p?.addressLine1 || !p?.city) missing.push("• Açık Adres / Şehir");
  if (!p?.emergencyContactName || !p?.emergencyContactPhone) {
    missing.push("• Acil Durum İletişim Kişisi & Telefonu");
  }
  if (!p?.universityName) missing.push("• Üniversite Adı");
  if (!p?.fieldOfStudy) missing.push("• Fakülte / Bölüm");
  if (!p?.universityGpa) missing.push("• Not Ortalaması (GPA)");

  if (student.program === "WORK_AND_TRAVEL") {
    if (!w?.englishLevel) missing.push("• İngilizce Seviyesi");
    if (w?.canSwim === null || w?.canSwim === undefined) {
      missing.push("• Yüzme Bilgisi");
    }
    if (!w?.jobStartDate || !w?.jobEndDate) {
      missing.push("• ABD İş Başlangıç / Bitiş Tarihleri");
    }
  }

  if (customNote?.trim()) {
    missing.push(`• Danışman Notu: ${customNote.trim()}`);
  }

  const missingFieldsText =
    missing.length > 0
      ? missing.join("\n")
      : "• Profil bilgilerinizi gözden geçirip güncel olduğundan emin olunuz.";

  await sendTemplatedEmail({
    templateKey: "MISSING_PROFILE_INFO",
    to: {
      name: student.user.fullName,
      email: student.user.email,
      phone: student.user.phone || undefined,
    },
    vars: {
      fullName: student.user.fullName,
      advisorName: staff.fullName,
      missingFields: missingFieldsText,
      portalUrl: PORTAL_URL,
    },
    force: true,
  });

  await prisma.notification.create({
    data: {
      userId: student.userId,
      type: "DEADLINE",
      title: "Eksik Profil Bilgilerini Tamamla",
      message: `${staff.fullName} profilinizdeki eksik alanları tamamlamanızı istedi (${missing.length} alan).`,
      linkUrl: "/profilim",
    },
  });

  await logStudentActivity({
    studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "PROFILE_UPDATED",
    title: "Eksik profil bilgisi hatırlatma e-postası gönderildi",
    description: missing.length > 0 ? `${missing.length} eksik alan bildirildi` : "Genel kontrol talebi",
  });

  revalidatePath(`/students/${studentId}`);
  return { success: true, missingCount: missing.length };
}

export async function sendDs160ReminderEmail(studentId: string) {
  const staff = await requireStaff();
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { user: true },
  });
  if (!student) return { success: false, error: "Öğrenci bulunamadı." };

  await sendTemplatedEmail({
    templateKey: "DS160_REMINDER",
    to: {
      name: student.user.fullName,
      email: student.user.email,
      phone: student.user.phone || undefined,
    },
    vars: {
      fullName: student.user.fullName,
      advisorName: staff.fullName,
      portalUrl: PORTAL_URL,
    },
    force: true,
  });

  await prisma.notification.create({
    data: {
      userId: student.userId,
      type: "DEADLINE",
      title: "DS-160 Formunu Doldur",
      message: `${staff.fullName} DS-160 taslak formunu portaldan doldurmanızı istedi.`,
      linkUrl: "/ds160",
    },
  });

  await logStudentActivity({
    studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "DS160_SUBMITTED",
    title: "DS-160 doldurma hatırlatma e-postası gönderildi",
  });

  revalidatePath(`/students/${studentId}`);
  return { success: true };
}

export async function sendDocumentReminderEmail(
  studentId: string,
  docType: DocumentType,
  advisorNote?: string,
) {
  const staff = await requireStaff();
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { user: true },
  });
  if (!student) return { success: false, error: "Öğrenci bulunamadı." };

  const docLabel = DOCUMENT_TYPE_LABELS[docType] || docType;

  await sendTemplatedEmail({
    templateKey: "DOCUMENT_REQUEST",
    to: {
      name: student.user.fullName,
      email: student.user.email,
      phone: student.user.phone || undefined,
    },
    vars: {
      fullName: student.user.fullName,
      documentName: docLabel,
      advisorNote: advisorNote?.trim() || "Lütfen okunaklı PDF veya fotoğraf formatında yükleyiniz.",
      portalUrl: PORTAL_URL,
      advisorName: staff.fullName,
    },
    force: true,
  });

  await prisma.notification.create({
    data: {
      userId: student.userId,
      type: "DEADLINE",
      title: `Belge Yükleme Talebi: ${docLabel}`,
      message: `${staff.fullName} "${docLabel}" belgenizi yüklemenizi istedi.`,
      linkUrl: "/belgelerim",
    },
  });

  await logStudentActivity({
    studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "DOCUMENT_REVISION",
    title: `Belge hatırlatması gönderildi: ${docLabel}`,
    description: advisorNote || null,
  });

  revalidatePath(`/students/${studentId}`);
  return { success: true };
}

export async function sendPaymentReceiptEmail(
  studentId: string,
  installmentId: string,
) {
  const staff = await requireStaff();
  const inst = await prisma.installment.findUnique({
    where: { id: installmentId },
    include: {
      payment: {
        include: { student: { include: { user: true } } },
      },
    },
  });
  if (!inst || inst.payment.studentId !== studentId) {
    return { success: false, error: "Taksit kaydı bulunamadı." };
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const receiptLink = `${baseUrl}/students/${studentId}/makbuz?installment=${inst.id}`;

  await sendTemplatedEmail({
    templateKey: "PAYMENT_RECEIPT",
    to: {
      name: inst.payment.student.user.fullName,
      email: inst.payment.student.user.email,
      phone: inst.payment.student.user.phone || undefined,
    },
    vars: {
      fullName: inst.payment.student.user.fullName,
      description: `${inst.payment.description} (${inst.sequence}. Taksit)`,
      amount: Number(inst.paidAmount ?? inst.amount).toLocaleString("tr-TR"),
      currency: inst.currency,
      paidDate: inst.paidAt
        ? new Date(inst.paidAt).toLocaleDateString("tr-TR")
        : new Date().toLocaleDateString("tr-TR"),
      receiptUrl: receiptLink,
    },
    force: true,
  });

  await logStudentActivity({
    studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "INSTALLMENT_PAID",
    title: `Ödeme makbuzu öğrenciye e-posta ile gönderildi (${inst.sequence}. Taksit)`,
  });

  revalidatePath(`/students/${studentId}`);
  return { success: true };
}

export async function sendStudentContractInvite(params: {
  studentId: string;
  title?: string;
  signUrl: string;
  provider?: string;
}) {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "Sözleşme göndermek için danışman veya yönetici yetkisi gereklidir." };
  }

  const rawUrl = (params.signUrl || "").trim();
  let parsedUrl: URL | null = null;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    parsedUrl = null;
  }
  const isBarePandaDocRoot =
    parsedUrl &&
    parsedUrl.hostname.toLowerCase().includes("pandadoc.com") &&
    (parsedUrl.pathname === "/" || parsedUrl.pathname === "");

  if (
    !parsedUrl ||
    (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") ||
    isBarePandaDocRoot
  ) {
    return {
      success: false,
      error: "Lütfen geçerli bir PandaDoc / e-imza belge bağlantısı (tam URL) girin.",
    };
  }

  const student = await prisma.student.findUnique({
    where: { id: params.studentId },
    include: { user: true },
  });
  if (!student) return { success: false, error: "Öğrenci bulunamadı." };

  const contract = await prisma.contract.create({
    data: {
      studentId: student.id,
      program: student.program,
      title: params.title?.trim() || `${PROGRAM_LABELS[student.program]} Katılım Sözleşmesi`,
      provider: params.provider || "PANDADOC",
      signUrl: rawUrl,
      status: "PENDING_SIGNATURE",
      sentAt: new Date(),
    },
  });

  const emailRes = await sendTemplatedEmail({
    templateKey: "CONTRACT_INVITE",
    to: {
      name: student.user.fullName,
      email: student.user.email,
      phone: student.user.phone || undefined,
    },
    vars: {
      fullName: student.user.fullName,
      program: PROGRAM_LABELS[student.program],
      contractUrl: rawUrl,
      advisorName: staff.fullName,
    },
    force: true,
  });

  await logStudentActivity({
    studentId: student.id,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "CONTRACT_SENT",
    title: `Sözleşme imza daveti gönderildi (${contract.provider})`,
    description: rawUrl,
  });

  revalidatePath(`/students/${student.id}`);
  return {
    success: true,
    contractId: contract.id,
    simulated: "simulated" in emailRes ? Boolean(emailRes.simulated) : false,
  };
}

export async function updateContractStatus(
  contractId: string,
  status: "NOT_SENT" | "PENDING_SIGNATURE" | "SIGNED" | "DECLINED",
  signedByName?: string,
) {
  const staff = await requireStaff();
  if (!isAdvisorOrAdmin(staff)) {
    return { success: false, error: "Sözleşme durumu güncellemek için danışman veya yönetici yetkisi gereklidir." };
  }

  const contract = await prisma.$transaction(async (tx) => {
    const updated = await tx.contract.update({
      where: { id: contractId },
      data: {
        status,
        signedAt: status === "SIGNED" ? new Date() : null,
        signedByName: status === "SIGNED" ? signedByName || "Öğrenci / Veli" : null,
      },
    });

    if (status === "SIGNED") {
      const existingContractDoc = await tx.document.findFirst({
        where: { studentId: updated.studentId, type: "CONTRACT" },
        orderBy: { createdAt: "desc" },
      });

      const resolvedUrl =
        updated.signUrl ||
        existingContractDoc?.fileUrl ||
        "PANDADOC_SIGNED";

      if (existingContractDoc) {
        await tx.document.update({
          where: { id: existingContractDoc.id },
          data: {
            verificationStatus: "APPROVED",
            rejectionReason: null,
            fileUrl: resolvedUrl,
            notes: "Online sözleşme (PandaDoc) imzalandı.",
          },
        });
      } else {
        await tx.document.create({
          data: {
            studentId: updated.studentId,
            type: "CONTRACT",
            fileName: `${updated.title || "Katılım Sözleşmesi"}.pdf`,
            fileUrl: resolvedUrl,
            verificationStatus: "APPROVED",
            uploadedByStudent: false,
            notes: "Online sözleşme (PandaDoc) üzerinden imzalandı.",
          },
        });
      }

      await tx.watDetail.updateMany({
        where: {
          studentId: updated.studentId,
          currentStage: "PRE_REGISTRATION",
        },
        data: {
          currentStage: "DOCUMENT_COLLECTION",
        },
      });
    }

    return updated;
  });

  await logStudentActivity({
    studentId: contract.studentId,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: status === "SIGNED" ? "CONTRACT_SIGNED" : "CONTRACT_SENT",
    title: `Sözleşme durumu güncellendi: ${status === "SIGNED" ? "İmzalandı" : status}`,
  });

  revalidatePath(`/students/${contract.studentId}`);
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  revalidatePath("/belgelerim");
  return { success: true };
}
