// lib/auth/session.ts
// ─────────────────────────────────────────────────────────────────────────────
// Server-side session helpers (Server Components, Server Actions, Route Handlers).
// ─────────────────────────────────────────────────────────────────────────────
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import type { Session } from "@supabase/supabase-js";
import type { Role, Program } from "@prisma/client";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { getJwtSecret } from "@/lib/auth/jwt";
import {
  STAFF_HOME,
  ACCOUNTING_HOME,
  STUDENT_HOME,
  LOGIN_PATH,
  isStaff,
  isStudent,
} from "@/lib/auth/roles";

// ── Public types ─────────────────────────────────────────────────────────────

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  customRoleId?: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  customRole?: {
    id: string;
    name: string;
    slug: string;
    permissions: Record<string, boolean>;
  } | null;
  advisorProfile?: {
    department: string | null;
    bio: string | null;
    allowedPrograms: Program[];
    canManageApprovals: boolean;
    canManageMarketing: boolean;
    canExportData: boolean;
    canViewAllLeads: boolean;
    canManageAccounting: boolean;
    canManageJobPool: boolean;
    canManagePartnerPool: boolean;
    monthlyTargetRegistrations: number;
  } | null;
};

const USER_AUTH_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  customRoleId: true,
  avatarUrl: true,
  isActive: true,
  customRole: {
    select: {
      id: true,
      name: true,
      slug: true,
      permissions: true,
    },
  },
  advisorProfile: {
    select: {
      department: true,
      bio: true,
      allowedPrograms: true,
      canManageApprovals: true,
      canManageMarketing: true,
      canExportData: true,
      canViewAllLeads: true,
      canManageAccounting: true,
      canManageJobPool: true,
      canManagePartnerPool: true,
      monthlyTargetRegistrations: true,
    },
  },
} as const;

export type SessionResult =
  | { session: Session; user: AuthUser }
  | { session: null; user: null };

// ── Core helpers ─────────────────────────────────────────────────────────────

export async function getSession(): Promise<Session | null> {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = cookies();

  // 1. Primary: Verify signed advice_session JWT cookie and query PostgreSQL
  const sessionToken = cookieStore.get("advice_session")?.value;
  if (sessionToken) {
    try {
      const decoded = jwt.verify(sessionToken, getJwtSecret()) as { sub?: string };
      if (decoded?.sub) {
        const dbUser = await prisma.user.findUnique({
          where: { id: decoded.sub },
          select: USER_AUTH_SELECT,
        });

        if (dbUser && dbUser.isActive) return dbUser as unknown as AuthUser;
      }
    } catch {
      // Token invalid or expired
    }
  }

  // 2. Fallback: Verified Supabase Auth session
  try {
    const session = await getSession();
    if (session?.user) {
      const dbUser = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: USER_AUTH_SELECT,
      });

      if (dbUser && dbUser.isActive) return dbUser as unknown as AuthUser;
    }
  } catch {
    // Supabase offline
  }

  return null;
}

// ── Route guards (server-side redirects) ─────────────────────────────────────

export async function requireAuth(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect(LOGIN_PATH);
  return user;
}

export async function requireRole(
  allowedRoles: Role[],
  unauthorizedRedirect: string,
): Promise<AuthUser> {
  const user = await requireAuth();
  if (!allowedRoles.includes(user.role)) {
    redirect(unauthorizedRedirect);
  }
  return user;
}

/**
 * Requires ADMIN, ADVISOR, or ACCOUNTING role.
 * Students hitting CRM pages are sent to the portal home.
 */
export async function requireStaff(): Promise<AuthUser> {
  return requireRole(["ADMIN", "ADVISOR", "ACCOUNTING"], STUDENT_HOME);
}

export function hasAccountingAccess(user: AuthUser): boolean {
  return (
    user.role === "ADMIN" ||
    user.role === "ACCOUNTING" ||
    Boolean(user.advisorProfile?.canManageAccounting)
  );
}

export function isAdvisorOrAdmin(user: AuthUser): boolean {
  return user.role === "ADMIN" || user.role === "ADVISOR";
}

export function canStaffAccessStudent(
  user: AuthUser,
  student: { program: Program; advisorId: string | null },
): boolean {
  if (user.role === "ADMIN" || user.role === "ACCOUNTING") {
    return true;
  }
  if (user.role === "ADVISOR") {
    if (student.advisorId === user.id) {
      return true;
    }
    const allowed = user.advisorProfile?.allowedPrograms ?? [];
    const canViewAll = user.advisorProfile?.canViewAllLeads ?? true;
    return canViewAll && (allowed.length === 0 || allowed.includes(student.program));
  }
  return false;
}

/**
 * Requires ADMIN or ADVISOR role (excludes ACCOUNTING from operational counseling mutations).
 */
export async function requireAdvisorOrAdmin(): Promise<AuthUser> {
  const user = await requireStaff();
  if (isAdvisorOrAdmin(user)) {
    return user;
  }
  redirect(ACCOUNTING_HOME);
}

/**
 * Requires ADMIN or ACCOUNTING role (or advisor with canManageAccounting).
 */
export async function requireAccounting(): Promise<AuthUser> {
  const user = await requireStaff();
  if (hasAccountingAccess(user)) {
    return user;
  }
  redirect(STAFF_HOME);
}

/**
 * Requires STUDENT role.
 * Staff hitting portal pages are sent to the CRM dashboard.
 */
export async function requireStudent(): Promise<AuthUser> {
  return requireRole(["STUDENT"], STAFF_HOME);
}

/**
 * Requires ADMIN role specifically.
 */
export async function requireAdmin(): Promise<AuthUser> {
  return requireRole(["ADMIN"], STAFF_HOME);
}

export function getHomePathForRole(role: Role): string {
  if (role === "ACCOUNTING") return ACCOUNTING_HOME;
  if (isStaff(role)) return STAFF_HOME;
  if (isStudent(role)) return STUDENT_HOME;
  return LOGIN_PATH;
}
