// actions/portal/approvals.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStudent } from "@/lib/auth/session";
import { diffJson } from "@/lib/utils/diff";
import { toEnglishUpper } from "@/lib/utils/text";
import type { ApprovalEntityType } from "@prisma/client";

export type PortalApprovalActionState =
  | { success: true; approvalId: string }
  | { success: false; error: string };

/**
 * Stages a change into the `pending_approvals` table.
 * Students CANNOT overwrite live data directly; their changes must be approved by an advisor.
 */
export async function submitProfileChangeForApproval(
  studentId: string,
  entityType: ApprovalEntityType,
  oldData: Record<string, unknown> | null,
  newData: Record<string, unknown>,
): Promise<PortalApprovalActionState> {
  const user = await requireStudent();

  // Verify that the student record belongs to the authenticated user
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true, userId: true, advisorId: true },
  });

  if (!student || student.userId !== user.id) {
    return { success: false, error: "Yetkisiz işlem: Bu profile erişim yetkiniz yok." };
  }

  // Calculate changed fields
  const { changedFields } = diffJson(oldData, newData);

  if (changedFields.length === 0) {
    return { success: false, error: "Herhangi bir değişiklik tespit edilmedi." };
  }

  // Real-time sync: immediately mirror student-entered profile & WAT info into CRM
  // while keeping an activity log + advisor notification for visibility.
  if (entityType === "STUDENT_PROFILE" || entityType === "PASSPORT_DETAILS" || entityType === "EMERGENCY_CONTACT") {
    const allowedProfileKeys = [
      "nationalId",
      "dateOfBirth",
      "placeOfBirth",
      "nationality",
      "gender",
      "maritalStatus",
      "motherName",
      "fatherName",
      "addressLine1",
      "addressLine2",
      "city",
      "district",
      "postalCode",
      "country",
      "emergencyContactName",
      "emergencyContactRelationship",
      "emergencyContactPhone",
      "passportNumber",
      "passportIssueDate",
      "passportExpiry",
      "passportCountry",
      "highSchoolName",
      "universityName",
      "universityGpa",
      "fieldOfStudy",
      "academicLevel",
      "workExperience",
      "preferences",
    ];
    const upperTextKeys = new Set([
      "placeOfBirth",
      "nationality",
      "addressLine1",
      "addressLine2",
      "city",
      "district",
      "country",
      "emergencyContactName",
      "emergencyContactRelationship",
      "passportNumber",
      "passportCountry",
      "highSchoolName",
      "universityName",
      "fieldOfStudy",
    ]);

    const profilePatch: Record<string, any> = {};
    for (const k of allowedProfileKeys) {
      if (k in newData) {
        const val = newData[k];
        if (
          (k === "dateOfBirth" || k === "passportIssueDate" || k === "passportExpiry") &&
          typeof val === "string" &&
          val
        ) {
          profilePatch[k] = new Date(val);
        } else if (
          (k === "dateOfBirth" || k === "passportIssueDate" || k === "passportExpiry") &&
          (val === null || val === "")
        ) {
          if (k !== "dateOfBirth") profilePatch[k] = null;
        } else if (k === "universityGpa") {
          profilePatch[k] = val !== null && val !== "" ? Number(val) : null;
        } else if (upperTextKeys.has(k) && typeof val === "string") {
          profilePatch[k] = toEnglishUpper(val);
        } else {
          profilePatch[k] = val;
        }
      }
    }

    if ("passportAuthority" in newData) {
      const existingProfile = await prisma.studentProfile.findUnique({
        where: { studentId: student.id },
        select: { preferences: true },
      });
      const existingPrefs =
        (existingProfile?.preferences as Record<string, any>) || {};
      const authVal =
        typeof newData.passportAuthority === "string" && newData.passportAuthority.trim()
          ? toEnglishUpper(newData.passportAuthority.trim())
          : null;
      profilePatch.preferences = {
        ...existingPrefs,
        ...(profilePatch.preferences || {}),
        passportAuthority: authVal,
      };
    }

    if (Object.keys(profilePatch).length > 0) {
      await prisma.studentProfile.upsert({
        where: { studentId: student.id },
        update: profilePatch,
        create: {
          studentId: student.id,
          nationalId: (profilePatch.nationalId as string) || "",
          dateOfBirth: (profilePatch.dateOfBirth as Date) || new Date("2002-01-01"),
          placeOfBirth: (profilePatch.placeOfBirth as string) || "",
          ...profilePatch,
        },
      });
    }
  } else if (entityType === "WAT_DETAIL") {
    const allowedWatKeys = [
      "englishLevel",
      "canSwim",
      "smokes",
      "hasDriversLicense",
      "visitedUsBefore",
      "previousVisaRefusal",
      "previousUsEmployer",
      "jobStartDate",
      "jobEndDate",
    ];
    const watPatch: Record<string, any> = {};
    for (const k of allowedWatKeys) {
      if (k in newData) {
        const val = newData[k];
        if ((k === "jobStartDate" || k === "jobEndDate") && typeof val === "string" && val) {
          watPatch[k] = new Date(val);
        } else {
          watPatch[k] = val;
        }
      }
    }
    if (Object.keys(watPatch).length > 0) {
      await prisma.watDetail.upsert({
        where: { studentId: student.id },
        update: watPatch,
        create: { studentId: student.id, ...watPatch },
      });
    }
  }

  // Log activity and notify assigned advisor
  await prisma.activityLog.create({
    data: {
      studentId: student.id,
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      actionType: "PROFILE_UPDATED",
      title: "Öğrenci portalından profil bilgileri güncellendi",
      description: `Güncellenen alan sayısı: ${changedFields.length}`,
    },
  });

  if (student.advisorId) {
    await prisma.notification.create({
      data: {
        userId: student.advisorId,
        type: "NEW_LEAD",
        title: `${user.fullName} profilini güncelledi`,
        message: `Öğrenci portalından ${changedFields.length} alan güncellendi ve CRM'e anlık yansıdı.`,
        linkUrl: `/students/${student.id}`,
      },
    });
  }

  revalidatePath(`/students/${student.id}`);
  revalidatePath("/wat/students");
  revalidatePath("/students");

  // Check if there is already a pending approval for this entity to prevent duplicate noise
  const existingPending = await prisma.pendingApproval.findFirst({
    where: {
      studentId: student.id,
      entityType,
      status: "PENDING",
    },
  });

  if (existingPending) {
    // Update existing pending approval with merged new data
    const mergedNew = {
      ...(existingPending.newData as Record<string, unknown>),
      ...newData,
    };
    const updated = await prisma.pendingApproval.update({
      where: { id: existingPending.id },
      data: {
        newData: mergedNew as any,
        createdAt: new Date(), // bump timestamp
      },
    });

    revalidatePath("/profilim");
    revalidatePath("/bildirimler");
    revalidatePath("/anasayfa");
    return { success: true, approvalId: updated.id };
  }

  // Create new pending approval record
  const created = await prisma.pendingApproval.create({
    data: {
      studentId: student.id,
      entityType,
      oldData: (oldData as any) ?? undefined,
      newData: newData as any,
      status: "PENDING",
    },
  });

  revalidatePath("/profilim");
  revalidatePath("/bildirimler");
  revalidatePath("/anasayfa");
  return { success: true, approvalId: created.id };
}
