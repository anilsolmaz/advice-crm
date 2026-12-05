// lib/security/shiftIpPolicy.ts
// Database-backed Office IP restriction policy for staff shift check-in/out.
import { prisma } from "@/lib/prisma";
import { isIpAllowed } from "@/lib/security/clientIp";

export const SHIFT_IP_POLICY_KEY = "shift_ip_policy";

export interface ShiftIpPolicy {
  enabled: boolean;
  allowedIps: string[];
  allowRemoteWithoutIp: boolean;
  exemptAdmins: boolean;
  enforceOnEndShift: boolean;
}

export const DEFAULT_SHIFT_IP_POLICY: ShiftIpPolicy = {
  enabled: false,
  allowedIps: [],
  allowRemoteWithoutIp: false,
  exemptAdmins: true,
  enforceOnEndShift: false,
};

const CACHE_TTL_MS = 60_000;
let cachedPolicy: { value: ShiftIpPolicy; expiresAt: number } | null = null;

export function invalidateShiftIpPolicyCache(): void {
  cachedPolicy = null;
}

export async function getShiftIpPolicy(): Promise<ShiftIpPolicy> {
  if (cachedPolicy && Date.now() < cachedPolicy.expiresAt) {
    return cachedPolicy.value;
  }

  try {
    const row = await prisma.systemSetting.findUnique({
      where: { key: SHIFT_IP_POLICY_KEY },
    });

    if (row) {
      const parsed = JSON.parse(row.value) as Partial<ShiftIpPolicy>;
      const allowedIps = Array.isArray(parsed.allowedIps)
        ? parsed.allowedIps
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.trim())
            .filter(Boolean)
        : [];

      const policy: ShiftIpPolicy = {
        enabled: Boolean(parsed.enabled),
        allowedIps,
        allowRemoteWithoutIp: Boolean(parsed.allowRemoteWithoutIp),
        exemptAdmins:
          typeof parsed.exemptAdmins === "boolean"
            ? parsed.exemptAdmins
            : DEFAULT_SHIFT_IP_POLICY.exemptAdmins,
        enforceOnEndShift: Boolean(parsed.enforceOnEndShift),
      };
      cachedPolicy = { value: policy, expiresAt: Date.now() + CACHE_TTL_MS };
      return policy;
    }

    // Optional env fallback only pre-populates allowedIps while keeping enabled: false
    const envIps = (process.env.OFFICE_ALLOWED_IPS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const policy: ShiftIpPolicy = {
      ...DEFAULT_SHIFT_IP_POLICY,
      allowedIps: envIps,
    };
    cachedPolicy = { value: policy, expiresAt: Date.now() + CACHE_TTL_MS };
    return policy;
  } catch {
    return DEFAULT_SHIFT_IP_POLICY;
  }
}

export function evaluateShiftIpAccess(params: {
  policy: ShiftIpPolicy;
  clientIp: string | null;
  role: string;
  workMode?: "OFFICE" | "REMOTE";
  action: "START" | "END";
}): { allowed: boolean; reason?: string } {
  const { policy, clientIp, role, workMode, action } = params;

  if (!policy.enabled) {
    return { allowed: true };
  }

  if (action === "END" && !policy.enforceOnEndShift) {
    return { allowed: true };
  }

  if (role === "ADMIN" && policy.exemptAdmins) {
    return { allowed: true };
  }

  if (action === "START" && workMode === "REMOTE" && policy.allowRemoteWithoutIp) {
    return { allowed: true };
  }

  if (policy.allowedIps.length === 0) {
    return { allowed: true };
  }

  if (isIpAllowed(clientIp, policy.allowedIps)) {
    return { allowed: true };
  }

  return {
    allowed: false,
    reason: `Mesai ${action === "START" ? "başlatma" : "bitirme"} işlemi yalnızca tanımlı ofis ağı üzerinden yapılabilir. (Algılanan IP: ${clientIp ?? "bilinmiyor"})`,
  };
}
