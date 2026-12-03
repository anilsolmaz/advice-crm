// actions/crm/hr.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireAdmin } from "@/lib/auth/session";

// Auto-close any open shifts from previous days at 23:59 (Gece otomatik kapanış)
export async function autoCloseStaleShifts() {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const stale = await prisma.workShift.findMany({
    where: {
      endedAt: null,
      startedAt: { lt: startOfToday },
    },
  });

  for (const shift of stale) {
    const endOfShiftDay = new Date(shift.startedAt);
    endOfShiftDay.setHours(23, 59, 0, 0);
    let extraBreak = 0;
    if (shift.breakStartedAt) {
      extraBreak = Math.max(
        0,
        Math.round((endOfShiftDay.getTime() - shift.breakStartedAt.getTime()) / 60000),
      );
    }
    await prisma.workShift.update({
      where: { id: shift.id },
      data: {
        endedAt: endOfShiftDay,
        breakStartedAt: null,
        breakMinutes: shift.breakMinutes + Math.min(extraBreak, 120),
        autoClosed: true,
      },
    });
  }
}

export async function startWorkShift(workMode: "OFFICE" | "REMOTE", notes?: string) {
  const staff = await requireStaff();
  await autoCloseStaleShifts();

  const open = await prisma.workShift.findFirst({
    where: { userId: staff.id, endedAt: null },
  });
  if (open) {
    return { success: false, error: "Zaten aktif bir mesainiz bulunuyor." };
  }

  await prisma.workShift.create({
    data: {
      userId: staff.id,
      workMode,
      startedAt: new Date(),
      notes: notes?.trim() || null,
    },
  });

  revalidatePath("/hr");
  revalidatePath("/profile");
  revalidatePath("/settings/profile");
  return { success: true };
}

export async function toggleShiftBreak(shiftId: string) {
  const staff = await requireStaff();
  const shift = await prisma.workShift.findFirst({
    where: { id: shiftId, userId: staff.id, endedAt: null },
  });
  if (!shift) return { success: false, error: "Aktif mesai bulunamadı." };

  if (shift.breakStartedAt) {
    const mins = Math.max(
      1,
      Math.round((Date.now() - shift.breakStartedAt.getTime()) / 60000),
    );
    await prisma.workShift.update({
      where: { id: shift.id },
      data: {
        breakStartedAt: null,
        breakMinutes: shift.breakMinutes + mins,
      },
    });
  } else {
    await prisma.workShift.update({
      where: { id: shift.id },
      data: { breakStartedAt: new Date() },
    });
  }

  revalidatePath("/hr");
  revalidatePath("/profile");
  revalidatePath("/settings/profile");
  return { success: true };
}

export async function endWorkShift(shiftId: string) {
  const staff = await requireStaff();
  const shift = await prisma.workShift.findFirst({
    where: { id: shiftId, userId: staff.id, endedAt: null },
  });
  if (!shift) return { success: false, error: "Aktif mesai bulunamadı." };

  let extraBreak = 0;
  if (shift.breakStartedAt) {
    extraBreak = Math.max(
      0,
      Math.round((Date.now() - shift.breakStartedAt.getTime()) / 60000),
    );
  }

  await prisma.workShift.update({
    where: { id: shift.id },
    data: {
      endedAt: new Date(),
      breakStartedAt: null,
      breakMinutes: shift.breakMinutes + extraBreak,
    },
  });

  revalidatePath("/hr");
  revalidatePath("/profile");
  revalidatePath("/settings/profile");
  return { success: true };
}

export async function createLeaveRequest(input: {
  type: "ANNUAL" | "SICK" | "EXCUSE" | "UNPAID";
  startDate: string;
  endDate: string;
  daysCount: number;
  reason?: string;
}) {
  const staff = await requireStaff();
  if (!input.startDate || !input.endDate || !input.daysCount || input.daysCount <= 0) {
    return { success: false, error: "Başlangıç, bitiş tarihi ve gün sayısı zorunludur." };
  }

  await prisma.leaveRequest.create({
    data: {
      userId: staff.id,
      type: input.type,
      startDate: new Date(input.startDate),
      endDate: new Date(input.endDate),
      daysCount: Number(input.daysCount),
      status: "PENDING",
      reason: input.reason?.trim() || null,
    },
  });

  revalidatePath("/hr");
  revalidatePath("/profile");
  revalidatePath("/settings/profile");
  return { success: true };
}

export async function reviewLeaveRequest(
  leaveId: string,
  status: "APPROVED" | "REJECTED",
  reviewNote?: string,
) {
  const admin = await requireAdmin();
  await prisma.leaveRequest.update({
    where: { id: leaveId },
    data: {
      status,
      reviewerId: admin.id,
      reviewedAt: new Date(),
      reviewNote: reviewNote?.trim() || null,
    },
  });

  revalidatePath("/hr");
  revalidatePath("/profile");
  revalidatePath("/settings/profile");
  return { success: true };
}
