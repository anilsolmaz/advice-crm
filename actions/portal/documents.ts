// actions/portal/documents.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStudent } from "@/lib/auth/session";
import { AGENCY_ONLY_DOC_TYPES } from "@/lib/portal/programConfig";
import { DOCUMENT_TYPE_LABELS } from "@/types/crm";
import type { DocumentType } from "@prisma/client";

export type PortalDocumentActionState =
  | { success: true; documentId: string }
  | { success: false; error: string };

/**
 * Registers an uploaded document in the database after the client uploads via /api/upload.
 * Creates/updates an entry in `documents` with status PENDING, records an entry in `pending_approvals`,
 * and notifies the assigned advisor.
 */
export async function registerUploadedDocument(
  studentId: string,
  type: DocumentType,
  fileName: string,
  fileUrl: string,
  fileSizeBytes?: number,
  mimeType?: string,
  expiryDate?: string,
  notes?: string,
): Promise<PortalDocumentActionState> {
  const user = await requireStudent();

  if (AGENCY_ONLY_DOC_TYPES.includes(type)) {
    return {
      success: false,
      error: "Bu belge yalnızca ADVICE danışmanınız tarafından yüklenebilir.",
    };
  }

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true, userId: true, advisorId: true },
  });

  if (!student || student.userId !== user.id) {
    return {
      success: false,
      error: "Yetkisiz işlem: Bu profile erişim yetkiniz yok.",
    };
  }

  const parsedExpiry = expiryDate ? new Date(expiryDate) : null;

  const doc = await prisma.$transaction(async (tx) => {
    // Check if student already has a document of this type; if so, update it to PENDING
    const existing = await tx.document.findFirst({
      where: { studentId: student.id, type },
      orderBy: { createdAt: "desc" },
    });

    const newDoc = existing
      ? await tx.document.update({
          where: { id: existing.id },
          data: {
            fileName,
            fileUrl,
            fileSizeBytes: fileSizeBytes ?? null,
            mimeType: mimeType ?? null,
            verificationStatus: "PENDING",
            rejectionReason: null,
            uploadedByStudent: true,
            expiryDate: parsedExpiry,
            notes: notes ?? null,
          },
        })
      : await tx.document.create({
          data: {
            studentId: student.id,
            type,
            fileName,
            fileUrl,
            fileSizeBytes: fileSizeBytes ?? null,
            mimeType: mimeType ?? null,
            verificationStatus: "PENDING",
            uploadedByStudent: true,
            expiryDate: parsedExpiry,
            notes: notes ?? null,
          },
        });

    await tx.pendingApproval.create({
      data: {
        studentId: student.id,
        entityType: "DOCUMENT",
        entityId: newDoc.id,
        oldData: undefined,
        newData: {
          documentId: newDoc.id,
          type,
          fileName,
          fileUrl,
          fileSizeBytes,
        },
        status: "PENDING",
      },
    });

    const typeLabel = DOCUMENT_TYPE_LABELS[type] || type;

    if (student.advisorId) {
      await tx.notification.create({
        data: {
          userId: student.advisorId,
          type: "DOCUMENT",
          title: `📄 ${user.fullName} Evrak Yükledi`,
          message: `${typeLabel} (${fileName}) belgesi onayınızı bekliyor.`,
          linkUrl: `/students/${student.id}`,
        },
      });
    }

    await tx.activityLog.create({
      data: {
        studentId: student.id,
        actorId: user.id,
        actorName: user.fullName,
        actorRole: "STUDENT",
        actionType: "DOCUMENT_UPLOADED",
        title: `Öğrenci Belge Yükledi: ${typeLabel}`,
        description: `Dosya: ${fileName} (Danışman onayı bekleniyor)`,
      },
    });

    return newDoc;
  });

  revalidatePath("/belgelerim");
  revalidatePath("/bildirimler");
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  revalidatePath(`/students/${student.id}`);
  revalidatePath("/approvals");

  return { success: true, documentId: doc.id };
}

/**
 * Allows a student to submit a bank transfer receipt (Dekont) or report an in-office cash payment (Elden Ödeme)
 * for a specific installment.
 */
export async function submitStudentInstallmentProof(params: {
  installmentId: string;
  paymentMethod: "BANK_TRANSFER" | "CASH_ELDEN";
  receiptUrl?: string;
  fileName?: string;
  notes?: string;
}) {
  const user = await requireStudent();

  const installment = await prisma.installment.findUnique({
    where: { id: params.installmentId },
    include: {
      payment: {
        include: { student: true },
      },
    },
  });

  if (!installment || installment.payment.student.userId !== user.id) {
    return { success: false, error: "Taksit kaydı bulunamadı." };
  }

  const student = installment.payment.student;
  const methodLabel =
    params.paymentMethod === "CASH_ELDEN"
      ? "Elden / Ofiste Ödeme Bildirimi"
      : "Havale / EFT Dekontu";

  await prisma.$transaction(async (tx) => {
    await tx.installment.update({
      where: { id: installment.id },
      data: {
        paymentMethod: params.paymentMethod,
        receiptUrl: params.receiptUrl || installment.receiptUrl || "ELDEN_BILDIRIM",
        notes: params.notes
          ? `[Öğrenci Bildirimi - ${methodLabel}]: ${params.notes}`
          : `[Öğrenci Bildirimi]: ${methodLabel} iletildi, onay bekleniyor.`,
      },
    });

    if (params.receiptUrl && params.fileName) {
      await tx.document.create({
        data: {
          studentId: student.id,
          type: "PAYMENT_RECEIPT",
          fileName: params.fileName,
          fileUrl: params.receiptUrl,
          verificationStatus: "PENDING",
          uploadedByStudent: true,
          notes: `${installment.sequence}. Taksit (${installment.amount} ${installment.currency}) - ${methodLabel}`,
        },
      });
    }

    if (student.advisorId) {
      await tx.notification.create({
        data: {
          userId: student.advisorId,
          type: "PAYMENT_OVERDUE",
          title: `💳 ${user.fullName} Ödeme Bildirimi / Dekont İletti`,
          message: `${installment.sequence}. Taksit (${installment.amount} ${installment.currency}) için ${methodLabel} gönderildi.`,
          linkUrl: `/students/${student.id}`,
        },
      });
    }

    await tx.activityLog.create({
      data: {
        studentId: student.id,
        actorId: user.id,
        actorName: user.fullName,
        actorRole: "STUDENT",
        actionType: "PAYMENT_PROOF_UPLOADED",
        title: `${installment.sequence}. Taksit İçin ${methodLabel} Gönderildi`,
        description: `Tutar: ${Number(installment.amount)} ${installment.currency}${params.notes ? ` · Not: ${params.notes}` : ""}`,
        metadata: {
          installmentId: installment.id,
          sequence: installment.sequence,
          amount: Number(installment.amount),
          currency: installment.currency,
          paymentMethod: params.paymentMethod,
          receiptUrl: params.receiptUrl || null,
          notes: params.notes || null,
        },
      },
    });
  });

  revalidatePath("/odemelerim");
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  revalidatePath(`/students/${student.id}`);
  revalidatePath("/accounting");

  return { success: true };
}
