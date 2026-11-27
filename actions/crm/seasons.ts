// actions/crm/seasons.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireAdmin } from "@/lib/auth/session";
import { logStudentActivity } from "@/lib/activity/activityLogger";
import type { Program } from "@prisma/client";

export async function createWatSeason(year: number, setAsDefault = false) {
  await requireAdmin();

  if (!year || year < 2024 || year > 2035) {
    return { success: false, error: "Geçerli bir sezon yılı giriniz (2024–2035)." };
  }

  const name = `${year} Sezonu`;

  await prisma.$transaction(async (tx) => {
    if (setAsDefault) {
      await tx.season.updateMany({
        where: { program: "WORK_AND_TRAVEL" },
        data: { isDefault: false },
      });
    }
    await tx.season.upsert({
      where: { year_program: { year, program: "WORK_AND_TRAVEL" } },
      update: { isActive: true, ...(setAsDefault ? { isDefault: true } : {}) },
      create: {
        name,
        year,
        program: "WORK_AND_TRAVEL",
        isActive: true,
        isDefault: setAsDefault,
      },
    });
  });

  revalidatePath("/wat/students");
  revalidatePath("/wat/reports");
  return { success: true };
}

/**
 * Defers (rolls over) an existing WAT student to a target season (e.g. 2026 -> 2027).
 * Preserves the previous season's student record untouched and creates a linked enrollment
 * in the new season cloning personal profile info.
 */
export async function deferStudentToSeason(
  studentId: string,
  targetYear: number,
) {
  const staff = await requireStaff();

  const source = await prisma.student.findUnique({
    where: { id: studentId },
    include: {
      user: true,
      profile: true,
      watDetail: true,
    },
  });

  if (!source) {
    return { success: false, error: "Öğrenci bulunamadı." };
  }

  const targetSeason = await prisma.season.upsert({
    where: { year_program: { year: targetYear, program: source.program as Program } },
    update: { isActive: true },
    create: {
      name: `${targetYear} Sezonu`,
      year: targetYear,
      program: source.program as Program,
      isActive: true,
    },
  });

  // Check if student already has an enrollment for this program & targetYear
  const existing = await prisma.student.findFirst({
    where: {
      userId: source.userId,
      program: source.program,
      termYear: targetYear,
    },
  });

  if (existing) {
    return {
      success: false,
      error: `${source.user.fullName} zaten ${targetYear} sezonunda kayıtlı.`,
    };
  }

  const newStudent = await prisma.$transaction(async (tx) => {
    // Mark old season enrollment as deferred/inactive while preserving all data
    await tx.student.update({
      where: { id: source.id },
      data: {
        isActive: false,
        enrollmentLabel: `${source.enrollmentLabel || `Work & Travel ${source.termYear}`} (${targetYear}'e Ertelendi)`,
      },
    });

    const created = await tx.student.create({
      data: {
        userId: source.userId,
        advisorId: source.advisorId || staff.id,
        program: source.program,
        termYear: targetYear,
        seasonId: targetSeason.id,
        enrollmentLabel: `Work & Travel ${targetYear} (Devir)`,
        isActive: true,
      },
    });

    if (source.profile) {
      const { id: _id, studentId: _sId, updatedAt: _u, ...profRest } = source.profile;
      await tx.studentProfile.create({
        data: {
          ...profRest,
          workExperience: profRest.workExperience ?? undefined,
          preferences: profRest.preferences ?? undefined,
          studentId: created.id,
        },
      });
    }

    if (source.program === "WORK_AND_TRAVEL") {
      await tx.watDetail.create({
        data: {
          studentId: created.id,
          englishLevel: source.watDetail?.englishLevel ?? null,
          canSwim: source.watDetail?.canSwim ?? null,
          smokes: source.watDetail?.smokes ?? null,
          hasDriversLicense: source.watDetail?.hasDriversLicense ?? null,
          visitedUsBefore: source.watDetail?.visitedUsBefore ?? null,
          previousVisaRefusal: source.watDetail?.previousVisaRefusal ?? null,
          previousUsEmployer: source.watDetail?.previousUsEmployer ?? null,
          currentStage: "PRE_REGISTRATION",
          ds160Status: "NOT_STARTED",
          notes: `${source.termYear} sezonundan devredildi.`,
        },
      });
    }

    return created;
  });

  await logStudentActivity({
    studentId: newStudent.id,
    actorId: staff.id,
    actorName: staff.fullName,
    actorRole: staff.role,
    actionType: "SEASON_TRANSFERRED",
    title: `${source.termYear} sezonundan ${targetYear} sezonuna aktarıldı`,
    description: `Önceki sezon kaydı arşivlendi.`,
  });

  revalidatePath("/wat/students");
  revalidatePath("/wat/reports");
  revalidatePath("/students");
  revalidatePath(`/students/${source.id}`);
  return { success: true, newStudentId: newStudent.id };
}
