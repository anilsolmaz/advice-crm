// actions/crm/hr.ts
"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireAdmin } from "@/lib/auth/session";
import {
  getClientIpFromHeaders,
  isValidIpOrCidr,
  normalizeIp,
} from "@/lib/security/clientIp";
import {
  getShiftIpPolicy,
  evaluateShiftIpAccess,
  invalidateShiftIpPolicyCache,
  SHIFT_IP_POLICY_KEY,
  type ShiftIpPolicy,
} from "@/lib/security/shiftIpPolicy";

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

  const clientIp = getClientIpFromHeaders(headers());
  const policy = await getShiftIpPolicy();
  const access = evaluateShiftIpAccess({
    policy,
    clientIp,
    role: staff.role,
    workMode,
    action: "START",
  });
  if (!access.allowed) {
    return { success: false, error: access.reason };
  }

  await prisma.workShift.create({
    data: {
      userId: staff.id,
      workMode,
      startedAt: new Date(),
      startIp: clientIp,
      notes: notes?.trim() || null,
    },
  });

  revalidatePath("/dashboard");
  revalidatePath("/hr");
  revalidatePath("/profile");
  revalidatePath("/settings/profile");
  revalidatePath("/", "layout");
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

  revalidatePath("/dashboard");
  revalidatePath("/hr");
  revalidatePath("/profile");
  revalidatePath("/settings/profile");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function endWorkShift(shiftId: string) {
  const staff = await requireStaff();
  const shift = await prisma.workShift.findFirst({
    where: { id: shiftId, userId: staff.id, endedAt: null },
  });
  if (!shift) return { success: false, error: "Aktif mesai bulunamadı." };

  const clientIp = getClientIpFromHeaders(headers());
  const policy = await getShiftIpPolicy();
  const access = evaluateShiftIpAccess({
    policy,
    clientIp,
    role: staff.role,
    action: "END",
  });
  if (!access.allowed) {
    return { success: false, error: access.reason };
  }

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
      endIp: clientIp,
      breakStartedAt: null,
      breakMinutes: shift.breakMinutes + extraBreak,
    },
  });

  revalidatePath("/dashboard");
  revalidatePath("/hr");
  revalidatePath("/profile");
  revalidatePath("/settings/profile");
  revalidatePath("/", "layout");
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

export async function saveShiftIpPolicy(input: ShiftIpPolicy) {
  const admin = await requireAdmin();

  const seen = new Set<string>();
  const cleanedIps: string[] = [];

  for (const rawEntry of input.allowedIps || []) {
    const trimmed = rawEntry.trim();
    if (!trimmed) continue;

    if (!isValidIpOrCidr(trimmed)) {
      return {
        success: false,
        error: `Geçersiz IP veya CIDR formatı: ${trimmed}`,
      };
    }

    let normalizedEntry = trimmed;
    if (trimmed.includes("/")) {
      const [ipPart, prefixPart] = trimmed.split("/");
      const normIp = normalizeIp(ipPart);
      normalizedEntry = `${normIp}/${prefixPart}`;
    } else {
      normalizedEntry = normalizeIp(trimmed) || trimmed;
    }

    const dedupeKey = normalizedEntry.toLowerCase();
    if (!seen.has(dedupeKey)) {
      seen.add(dedupeKey);
      cleanedIps.push(normalizedEntry);
    }
  }

  if (input.enabled && cleanedIps.length === 0) {
    return {
      success: false,
      error: "IP kısıtlamasını etkinleştirmek için en az bir ofis IP adresi eklemelisiniz.",
    };
  }

  const policy: ShiftIpPolicy = {
    enabled: Boolean(input.enabled),
    allowedIps: cleanedIps,
    allowRemoteWithoutIp: Boolean(input.allowRemoteWithoutIp),
    exemptAdmins: Boolean(input.exemptAdmins),
    enforceOnEndShift: Boolean(input.enforceOnEndShift),
  };

  await prisma.systemSetting.upsert({
    where: { key: SHIFT_IP_POLICY_KEY },
    create: {
      key: SHIFT_IP_POLICY_KEY,
      value: JSON.stringify(policy),
      updatedBy: admin.id,
    },
    update: {
      value: JSON.stringify(policy),
      updatedBy: admin.id,
    },
  });

  invalidateShiftIpPolicyCache();

  revalidatePath("/settings");
  revalidatePath("/hr");
  revalidatePath("/dashboard");
  revalidatePath("/", "layout");

  return { success: true, policy };
}
