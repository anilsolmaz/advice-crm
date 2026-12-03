// actions/portal/cv.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStudent } from "@/lib/auth/session";
import { toEnglishAscii, toEnglishUpper } from "@/lib/utils/text";

export interface CvWorkExperienceItem {
  companyName: string;
  cityCountry: string;
  jobTitle: string;
  supervisor: string;
  startDate: string;
  endDate: string;
  duties: string;
}

export interface CvLanguageItem {
  language: string;
  level: string;
}

export interface StudentCvPayload {
  // Contact
  phone: string;
  whatsappSkypeId: string;
  avatarUrl?: string | null;

  // Personal
  gender: string;
  dateOfBirth: string;
  nationality: string;
  placeOfBirth: string;
  city: string;
  country: string;
  district: string;
  postalCode: string;
  addressLine1: string;
  smokes: "YES" | "NO" | "";
  canSwim: "YES" | "NO" | "";
  hasDriversLicense: "YES" | "NO" | "";

  // Program
  availableFrom: string;
  availableUntil: string;
  desiredPosition: string;
  desiredLocation: string;
  lengthOfStay: string;

  // Work Experience (1..3)
  workExperiences: CvWorkExperienceItem[];

  // Education
  universityName: string;
  fieldOfStudy: string;
  yearOfStudy: string;
  universityGpa: string;
  expectedGraduation: string;
  holidayStart: string;
  holidayEnd: string;

  // Languages & Computer Skills
  languages: CvLanguageItem[];
  computerSkills: string;

  // About You
  personality: string;
  hobbies: string;
  whyHireMe: string;
}

export async function saveStudentCvForm(
  studentId: string,
  payload: StudentCvPayload,
  options?: { submitForApproval?: boolean },
): Promise<{ success: boolean; error?: string }> {
  const submitForApproval = options?.submitForApproval !== false;
  const user = await requireStudent();

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: {
      user: true,
      profile: true,
    },
  });

  if (!student || student.userId !== user.id) {
    return { success: false, error: "Yetkisiz işlem." };
  }

  const upper = (v?: string | null) => toEnglishUpper((v || "").trim());
  const ascii = (v?: string | null) => toEnglishAscii((v || "").trim());

  const cleanExperiences = (payload.workExperiences || [])
    .slice(0, 3)
    .map((exp) => ({
      companyName: upper(exp.companyName),
      cityCountry: upper(exp.cityCountry),
      jobTitle: upper(exp.jobTitle),
      supervisor: upper(exp.supervisor),
      startDate: (exp.startDate || "").trim(),
      endDate: (exp.endDate || "").trim(),
      duties: ascii(exp.duties),
    }))
    .filter(
      (exp) =>
        exp.companyName ||
        exp.jobTitle ||
        exp.duties ||
        exp.cityCountry ||
        exp.supervisor,
    );

  const cleanLanguages = (payload.languages || [])
    .slice(0, 3)
    .map((l) => ({
      language: upper(l.language),
      level: upper(l.level),
    }))
    .filter((l) => l.language);

  const existingPrefs =
    (student.profile?.preferences as Record<string, any>) || {};

  const updatedPrefs: Record<string, any> = {
    ...existingPrefs,
    whatsappSkypeId: ascii(payload.whatsappSkypeId),
    desiredPosition: upper(payload.desiredPosition),
    desiredLocation: upper(payload.desiredLocation),
    lengthOfStay: upper(payload.lengthOfStay),
    yearOfStudy: upper(payload.yearOfStudy),
    expectedGraduation: upper(payload.expectedGraduation),
    holidayStart: (payload.holidayStart || "").trim(),
    holidayEnd: (payload.holidayEnd || "").trim(),
    languages: cleanLanguages,
    computerSkills: ascii(payload.computerSkills),
    personality: ascii(payload.personality),
    hobbies: ascii(payload.hobbies),
    whyHireMe: ascii(payload.whyHireMe),
  };

  const parsedGpa =
    payload.universityGpa && !Number.isNaN(Number(payload.universityGpa))
      ? Number(payload.universityGpa)
      : null;

  const parsedDob = payload.dateOfBirth
    ? new Date(payload.dateOfBirth)
    : student.profile?.dateOfBirth || new Date("2002-01-01");

  const parsedStart = payload.availableFrom
    ? new Date(payload.availableFrom)
    : null;
  const parsedEnd = payload.availableUntil
    ? new Date(payload.availableUntil)
    : null;

  const existingProfile = student.profile;
  const nextGender = upper(payload.gender) || existingProfile?.gender || null;
  const nextNationality =
    upper(payload.nationality) || existingProfile?.nationality || "TURKISH";
  const nextPlaceOfBirth =
    upper(payload.placeOfBirth) || existingProfile?.placeOfBirth || "";
  const nextCity = upper(payload.city) || existingProfile?.city || null;
  const nextCountry =
    upper(payload.country) || existingProfile?.country || "TURKEY";
  const nextDistrict =
    upper(payload.district) || existingProfile?.district || null;
  const nextPostalCode =
    upper(payload.postalCode) || existingProfile?.postalCode || null;
  const nextAddressLine1 =
    upper(payload.addressLine1) || existingProfile?.addressLine1 || null;
  const nextUniversityName =
    upper(payload.universityName) || existingProfile?.universityName || null;
  const nextFieldOfStudy =
    upper(payload.fieldOfStudy) || existingProfile?.fieldOfStudy || null;
  const nextUniversityGpa =
    parsedGpa !== null ? parsedGpa : existingProfile?.universityGpa ?? null;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: student.userId },
      data: {
        phone: payload.phone.trim() || student.user.phone,
        ...(payload.avatarUrl ? { avatarUrl: payload.avatarUrl } : {}),
      },
    });

    await tx.studentProfile.upsert({
      where: { studentId: student.id },
      update: {
        gender: nextGender,
        dateOfBirth: parsedDob,
        nationality: nextNationality,
        placeOfBirth: nextPlaceOfBirth,
        city: nextCity,
        country: nextCountry,
        district: nextDistrict,
        postalCode: nextPostalCode,
        addressLine1: nextAddressLine1,
        universityName: nextUniversityName,
        fieldOfStudy: nextFieldOfStudy,
        universityGpa: nextUniversityGpa,
        workExperience: cleanExperiences as any,
        preferences: updatedPrefs as any,
      },
      create: {
        studentId: student.id,
        nationalId: existingProfile?.nationalId || "",
        dateOfBirth: parsedDob,
        placeOfBirth: nextPlaceOfBirth,
        nationality: nextNationality,
        gender: nextGender,
        city: nextCity,
        country: nextCountry,
        district: nextDistrict,
        postalCode: nextPostalCode,
        addressLine1: nextAddressLine1,
        universityName: nextUniversityName,
        fieldOfStudy: nextFieldOfStudy,
        universityGpa: nextUniversityGpa,
        workExperience: cleanExperiences as any,
        preferences: updatedPrefs as any,
      },
    });

    const englishEntry = cleanLanguages.find((l) =>
      l.language.includes("ENGLISH"),
    );

    await tx.watDetail.upsert({
      where: { studentId: student.id },
      update: {
        smokes:
          payload.smokes === "YES"
            ? true
            : payload.smokes === "NO"
            ? false
            : null,
        canSwim:
          payload.canSwim === "YES"
            ? true
            : payload.canSwim === "NO"
            ? false
            : null,
        hasDriversLicense:
          payload.hasDriversLicense === "YES"
            ? true
            : payload.hasDriversLicense === "NO"
            ? false
            : null,
        ...(parsedStart ? { jobStartDate: parsedStart } : {}),
        ...(parsedEnd ? { jobEndDate: parsedEnd } : {}),
        ...(englishEntry?.level ? { englishLevel: englishEntry.level } : {}),
      },
      create: {
        studentId: student.id,
        smokes:
          payload.smokes === "YES"
            ? true
            : payload.smokes === "NO"
            ? false
            : null,
        canSwim:
          payload.canSwim === "YES"
            ? true
            : payload.canSwim === "NO"
            ? false
            : null,
        hasDriversLicense:
          payload.hasDriversLicense === "YES"
            ? true
            : payload.hasDriversLicense === "NO"
            ? false
            : null,
        ...(parsedStart ? { jobStartDate: parsedStart } : {}),
        ...(parsedEnd ? { jobEndDate: parsedEnd } : {}),
        ...(englishEntry?.level ? { englishLevel: englishEntry.level } : {}),
      },
    });

    // Upsert CV Document & PendingApproval only when explicitly submitted by student
    if (submitForApproval) {
      const existingCvDoc = await tx.document.findFirst({
        where: { studentId: student.id, type: "CV" },
        orderBy: { createdAt: "desc" },
      });

      const cvDoc = existingCvDoc
        ? await tx.document.update({
            where: { id: existingCvDoc.id },
            data: {
              fileName: "ADVICE_WAT_APPLICATION_CV.pdf",
              fileUrl: "SYSTEM_CV",
              verificationStatus: "PENDING",
              rejectionReason: null,
              uploadedByStudent: true,
              notes: "Öğrenci portalından CV Formu üzerinden oluşturuldu / güncellendi.",
            },
          })
        : await tx.document.create({
            data: {
              studentId: student.id,
              type: "CV",
              fileName: "ADVICE_WAT_APPLICATION_CV.pdf",
              fileUrl: "SYSTEM_CV",
              verificationStatus: "PENDING",
              uploadedByStudent: true,
              notes: "Öğrenci portalından CV Formu üzerinden oluşturuldu.",
            },
          });

      const existingPending = await tx.pendingApproval.findFirst({
        where: {
          studentId: student.id,
          entityType: "DOCUMENT",
          entityId: cvDoc.id,
          status: "PENDING",
        },
      });

      if (!existingPending) {
        await tx.pendingApproval.create({
          data: {
            studentId: student.id,
            entityType: "DOCUMENT",
            entityId: cvDoc.id,
            newData: {
              documentId: cvDoc.id,
              type: "CV",
              fileName: "ADVICE_WAT_APPLICATION_CV.pdf",
              fileUrl: "SYSTEM_CV",
            },
            status: "PENDING",
          },
        });
      }

      await tx.activityLog.create({
        data: {
          studentId: student.id,
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          actionType: "CV_UPDATED",
          title: "Öğrenci İngilizce CV / Başvuru Formunu Güncelledi",
          description: "Work & Travel CV bilgileri kaydedildi ve danışman onayına sunuldu.",
        },
      });

      if (student.advisorId) {
        await tx.notification.create({
          data: {
            userId: student.advisorId,
            type: "DOCUMENT",
            title: `📝 ${student.user.fullName} İngilizce CV Formunu Doldurdu`,
            message:
              "Öğrenci CV sorularını tamamladı. İncelemek ve PDF çıktısı almak için öğrenci kartına gidin.",
            linkUrl: `/students/${student.id}/cv`,
          },
        });
      }
    }
  });

  revalidatePath("/cv");
  revalidatePath("/anasayfa");
  revalidatePath("/programim");
  revalidatePath("/belgelerim");
  revalidatePath("/profilim");
  revalidatePath("/approvals");
  revalidatePath(`/students/${student.id}`);
  revalidatePath(`/students/${student.id}/cv`);

  return { success: true };
}
