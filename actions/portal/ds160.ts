// actions/portal/ds160.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireStaff } from "@/lib/auth/session";
import { toEnglishUpper } from "@/lib/utils/text";

export interface Ds160FormPayload {
  // Read-only for student (advisor-managed)
  confirmationNo?: string;
  sevisId?: string;

  // Personal & Passport
  surname?: string;
  givenNames?: string;
  maritalStatus?: string;
  homeAddress?: string;
  homePhone?: string;
  passportNumber?: string;
  passportIssuingAuthority?: string;
  lostPassportBefore?: string;

  // Travel & US Contact
  consulateLocation?: string;
  intendedArrivalDate?: string;
  intendedLengthOfStay?: string;
  usContactName?: string;
  usContactAddress?: string;
  usContactCityState?: string;
  usContactPhone?: string;
  usContactEmail?: string;
  previouslyVisitedUs?: string;
  previousUsTravelDetails?: string;
  previousVisaRefused?: string;
  previousVisaRefusalDetails?: string;

  // Family
  fatherFullName?: string;
  fatherBirthDate?: string;
  motherFullName?: string;
  motherBirthDate?: string;
  hasUsRelatives?: string;
  usRelativesDetails?: string;

  // Education, Work & Social Media
  currentUniversity?: string;
  currentMajor?: string;
  socialMediaHandles?: string;
  additionalNotes?: string;

  status?: "DRAFT" | "SUBMITTED" | "APPROVED";
}

function sanitizeDs160Data(payload: Ds160FormPayload): Record<string, any> {
  const cleaned: Record<string, any> = {};
  const skipKeys = new Set(["confirmationNo", "sevisId", "status"]);
  const emailKeys = new Set(["usContactEmail"]);
  const rawKeys = new Set([
    "intendedArrivalDate",
    "fatherBirthDate",
    "motherBirthDate",
    "homePhone",
    "usContactPhone",
    "socialMediaHandles",
  ]);

  for (const [key, value] of Object.entries(payload)) {
    if (skipKeys.has(key) || value === undefined || value === null) continue;
    const str = String(value).trim();
    if (emailKeys.has(key)) {
      cleaned[key] = str.toLowerCase();
    } else if (rawKeys.has(key)) {
      cleaned[key] = str;
    } else {
      cleaned[key] = toEnglishUpper(str);
    }
  }
  return cleaned;
}

export async function saveStudentDs160Form(
  studentId: string,
  payload: Ds160FormPayload,
): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { user: true },
  });

  if (!student) {
    return { success: false, error: "Öğrenci bulunamadı." };
  }

  // Only the student themselves or staff can update
  if (user.role === "STUDENT" && student.userId !== user.id) {
    return { success: false, error: "Yetkisiz işlem." };
  }

  const nextStatus = payload.status || "SUBMITTED";
  const sanitizedData = sanitizeDs160Data(payload);

  // CRITICAL: Students CANNOT set or clear ds160ConfirmationNo or sevisId.
  const isStaffUser = user.role !== "STUDENT";

  await prisma.watDetail.upsert({
    where: { studentId },
    create: {
      studentId,
      ds160Status: nextStatus,
      ds160Data: sanitizedData,
      ...(isStaffUser && payload.confirmationNo !== undefined
        ? {
            ds160ConfirmationNo: payload.confirmationNo
              ? toEnglishUpper(payload.confirmationNo.trim())
              : null,
          }
        : {}),
      ...(isStaffUser && payload.sevisId
        ? { sevisId: toEnglishUpper(payload.sevisId.trim()) }
        : {}),
    },
    update: {
      ds160Status: nextStatus,
      ds160Data: sanitizedData,
      ...(isStaffUser && payload.confirmationNo !== undefined
        ? {
            ds160ConfirmationNo: payload.confirmationNo
              ? toEnglishUpper(payload.confirmationNo.trim())
              : null,
          }
        : {}),
      ...(isStaffUser && payload.sevisId !== undefined
        ? {
            sevisId: payload.sevisId
              ? toEnglishUpper(payload.sevisId.trim())
              : null,
          }
        : {}),
    },
  });

  if (user.role === "STUDENT") {
    await prisma.activityLog.create({
      data: {
        studentId,
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        actionType: "DS160_UPDATED",
        title:
          nextStatus === "DRAFT"
            ? "DS-160 Taslağı Kaydedildi"
            : "Öğrenci DS-160 Bilgi Formunu Gönderdi",
        description:
          nextStatus === "DRAFT"
            ? "Öğrenci DS-160 bilgi toplama formunu taslak olarak kaydetti."
            : "DS-160 formu danışman incelemesine iletildi.",
      },
    });

    if (student.advisorId && nextStatus === "SUBMITTED") {
      await prisma.notification.create({
        data: {
          userId: student.advisorId,
          type: "DEADLINE",
          title: `📋 ${student.user.fullName} DS-160 Formunu Gönderdi`,
          message:
            "Öğrenci DS-160 bilgi toplama formunu doldurup gönderdi. İncelemek ve CEAC barkodunu girmek için tıklayın.",
          linkUrl: `/students/${studentId}`,
        },
      });
    }
  }

  revalidatePath("/ds160");
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  revalidatePath(`/students/${studentId}`);
  return { success: true };
}

export async function updateAdvisorDs160Settings(
  studentId: string,
  params: {
    ds160ConfirmationNo?: string;
    sevisId?: string;
    ds160Status?: string;
    notifyStudent?: boolean;
  },
): Promise<{ success: boolean; error?: string }> {
  const advisor = await requireStaff();

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { user: true },
  });

  if (!student) {
    return { success: false, error: "Öğrenci bulunamadı." };
  }

  const cleanConfirmation =
    params.ds160ConfirmationNo !== undefined
      ? params.ds160ConfirmationNo.trim()
        ? toEnglishUpper(params.ds160ConfirmationNo.trim())
        : null
      : undefined;

  const cleanSevis =
    params.sevisId !== undefined
      ? params.sevisId.trim()
        ? toEnglishUpper(params.sevisId.trim())
        : null
      : undefined;

  await prisma.watDetail.upsert({
    where: { studentId },
    create: {
      studentId,
      ...(cleanConfirmation !== undefined ? { ds160ConfirmationNo: cleanConfirmation } : {}),
      ...(cleanSevis !== undefined ? { sevisId: cleanSevis } : {}),
      ...(params.ds160Status ? { ds160Status: params.ds160Status } : {}),
    },
    update: {
      ...(cleanConfirmation !== undefined ? { ds160ConfirmationNo: cleanConfirmation } : {}),
      ...(cleanSevis !== undefined ? { sevisId: cleanSevis } : {}),
      ...(params.ds160Status ? { ds160Status: params.ds160Status } : {}),
    },
  });

  if (params.notifyStudent) {
    await prisma.notification.create({
      data: {
        userId: student.userId,
        type: "DEADLINE",
        title: "📋 DS-160 Bilgi Formunuz Doldurulmaya Hazır",
        message:
          "Danışmanınız ABD Vizesi DS-160 bilgi toplama formunu sizin için açtı. Lütfen İngilizce ve BÜYÜK HARF ile doldurup gönderin.",
        linkUrl: "/ds160",
      },
    });

    await prisma.activityLog.create({
      data: {
        studentId,
        actorId: advisor.id,
        actorName: advisor.fullName,
        actorRole: advisor.role,
        actionType: "DS160_OPENED",
        title: "DS-160 Formu Öğrenciye Açıldı",
        description: "Danışman öğrenciye DS-160 bilgi toplama formunu iletti.",
      },
    });
  } else {
    await prisma.activityLog.create({
      data: {
        studentId,
        actorId: advisor.id,
        actorName: advisor.fullName,
        actorRole: advisor.role,
        actionType: "DS160_ADMIN_UPDATED",
        title: "Danışman DS-160 Barkod / SEVIS Bilgisini Güncelledi",
        description: `DS-160 No: ${cleanConfirmation || "—"} · SEVIS: ${cleanSevis || "—"}`,
      },
    });
  }

  revalidatePath("/ds160");
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  revalidatePath(`/students/${studentId}`);
  return { success: true };
}
