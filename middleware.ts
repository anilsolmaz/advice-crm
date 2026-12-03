// middleware.ts
// ─────────────────────────────────────────────────────────────────────────────
// Next.js Edge Middleware — runs before every matched request.
//
// Responsibilities:
//   1. Refresh Supabase session cookies (keep JWT alive across page navigations)
//   2. Enforce route protection:
//        • CRM paths   (/dashboard, /leads, /students, …) → ADMIN | ADVISOR only
//        • Portal paths (/anasayfa, /profilim, …)          → STUDENT only
//        • /login                                           → redirect to home if already logged in
//
// Role resolution strategy:
//   The middleware reads the role from a lightweight custom cookie `x-user-role`
//   that is set by the login Server Action and cleared on logout.
//   This avoids a Prisma/DB call on every request (Edge runtime cannot use Prisma).
//   Actual data access is still protected by Supabase RLS regardless of this cookie.
//
// ─────────────────────────────────────────────────────────────────────────────
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Role } from "@prisma/client";
import { getJwtSecret } from "@/lib/auth/jwt";
import {
  isCrmPath,
  isPortalPath,
  STAFF_HOME,
  STUDENT_HOME,
  LOGIN_PATH,
  isStaff,
  isStudent,
} from "@/lib/auth/roles";

export { LOGIN_PATH };

// ── Role cookie ───────────────────────────────────────────────────────────────
// Name of the plain-text cookie that stores the user role after login.
// Value is one of: "ADMIN" | "ADVISOR" | "STUDENT"
// Security: this cookie is used only for routing (redirects). All data access
// remains enforced by Supabase RLS policies, which use the JWT — not this cookie.
export const ROLE_COOKIE = "x-user-role" as const;

function base64UrlToUint8Array(b64u: string): Uint8Array {
  const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
  const binary = atob(b64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson<T = Record<string, unknown>>(b64u: string): T | null {
  try {
    const bytes = base64UrlToUint8Array(b64u);
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

async function verifyAdviceSessionEdge(
  token: string,
): Promise<{ valid: boolean; role?: Role }> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
      return { valid: false };
    }
    const [headerB64, payloadB64, sigB64] = parts;
    const header = decodeBase64UrlJson<{ alg?: string }>(headerB64);
    const payload = decodeBase64UrlJson<{
      sub?: string;
      role?: Role;
      exp?: number;
    }>(payloadB64);

    if (!header || header.alg !== "HS256" || !payload || typeof payload.sub !== "string") {
      return { valid: false };
    }
    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return { valid: false };
    }

    const secretBytes = new TextEncoder().encode(getJwtSecret());
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      secretBytes,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );

    const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const expectedSig = new Uint8Array(
      await crypto.subtle.sign("HMAC", cryptoKey, signingInput),
    );
    const sigBytes = base64UrlToUint8Array(sigB64);

    if (expectedSig.length !== sigBytes.length) {
      return { valid: false };
    }
    let diff = 0;
    for (let i = 0; i < expectedSig.length; i++) {
      diff |= expectedSig[i] ^ sigBytes[i];
    }
    if (diff !== 0) {
      return { valid: false };
    }
    return { valid: true, role: payload.role };
  } catch (err) {
    console.error(
      "[middleware] verifyAdviceSessionEdge error:",
      err instanceof Error ? err.message : String(err),
    );
    return { valid: false };
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ── Build mutable response so we can set cookies ───────────────────────────
  let response = NextResponse.next({ request });
  const adviceSessionToken = request.cookies.get("advice_session")?.value;
  const jwtCheck = adviceSessionToken
    ? await verifyAdviceSessionEdge(adviceSessionToken)
    : { valid: false };
  const hasAdviceSession = jwtCheck.valid;
  const hasStaleAdviceCookie = Boolean(adviceSessionToken) && !jwtCheck.valid;
  const roleCookie = request.cookies.get(ROLE_COOKIE)?.value as Role | undefined;
  const effectiveRole = (jwtCheck.role || roleCookie) as Role | undefined;

  function clearStaleCookies(res: NextResponse): NextResponse {
    if (hasStaleAdviceCookie) {
      res.cookies.delete("advice_session");
      res.cookies.delete(ROLE_COOKIE);
      res.cookies.delete("x-user-id");
    }
    return res;
  }

  let hasSupabaseUser = false;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const isMockSupabase = !supabaseUrl || supabaseUrl.includes("example.supabase.co");

  // Only call remote supabase if we don't have local advice_session and not mock
  if (!hasAdviceSession && !isMockSupabase) {
    try {
      const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookies: {
            getAll() {
              return request.cookies.getAll();
            },
            setAll(cookiesToSet: Array<{ name: string; value: string; options?: any }>) {
              cookiesToSet.forEach(({ name, value }) =>
                request.cookies.set(name, value),
              );
              response = NextResponse.next({ request });
              cookiesToSet.forEach(({ name, value, options }) =>
                response.cookies.set(name, value, options),
              );
            },
          },
        },
      );
      const {
        data: { user },
      } = await supabase.auth.getUser();
      hasSupabaseUser = !!user;
    } catch {
      hasSupabaseUser = false;
    }
  }

  // Fully authenticated only if verified JWT advice_session or active Supabase session is present
  const hasSession = hasSupabaseUser || hasAdviceSession;
  const isAuthenticated = hasSession && !!effectiveRole;

  // ── 2. /login, /kurumsal-giris or root / — redirect only if genuinely authenticated with a valid session ──
  if (pathname === LOGIN_PATH || pathname === "/kurumsal-giris") {
    // Only redirect away from login if user has a verified active session
    if (hasSession && effectiveRole) {
      const home = isStaff(effectiveRole) ? STAFF_HOME : STUDENT_HOME;
      return NextResponse.redirect(new URL(home, request.url));
    }
    return clearStaleCookies(response);
  }

  if (pathname === "/") {
    if (isAuthenticated && effectiveRole) {
      const home = isStaff(effectiveRole) ? STAFF_HOME : STUDENT_HOME;
      return NextResponse.redirect(new URL(home, request.url));
    }
    return clearStaleCookies(NextResponse.redirect(new URL(LOGIN_PATH, request.url)));
  }

  // ── 3. CRM paths — require ADMIN | ADVISOR ────────────────────────────────
  if (isCrmPath(pathname)) {
    if (!isAuthenticated) {
      const redirectUrl = new URL(LOGIN_PATH, request.url);
      redirectUrl.searchParams.set("next", pathname);
      return clearStaleCookies(NextResponse.redirect(redirectUrl));
    }

    if (effectiveRole && isStudent(effectiveRole)) {
      // Authenticated student trying to access staff-only area
      return NextResponse.redirect(new URL(STUDENT_HOME, request.url));
    }

    return clearStaleCookies(response);
  }

  // ── 4. Portal paths — require STUDENT ─────────────────────────────────────
  if (isPortalPath(pathname)) {
    if (!isAuthenticated) {
      const redirectUrl = new URL(LOGIN_PATH, request.url);
      redirectUrl.searchParams.set("next", pathname);
      return clearStaleCookies(NextResponse.redirect(redirectUrl));
    }

    if (effectiveRole && isStaff(effectiveRole)) {
      // Authenticated staff trying to access student-only area
      return NextResponse.redirect(new URL(STAFF_HOME, request.url));
    }

    return clearStaleCookies(response);
  }

  // ── 5. Public paths (/auth/callback, /api/webhooks, etc.) — pass through ───
  return clearStaleCookies(response);
}

export const config = {
  matcher: [
    /*
     * Match all request paths EXCEPT:
     *   - _next/static  (Next.js static assets)
     *   - _next/image   (Next.js image optimizer)
     *   - favicon.ico, sitemap.xml, robots.txt
     *   - Files with an extension (e.g. .png, .svg, .woff2)
     */
    "/((?!_next/static|_next/image|favicon\\.ico|sitemap\\.xml|robots\\.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf|otf|eot|css|js|json)$).*)",
  ],
};
