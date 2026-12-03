// lib/auth/jwt.ts
// Lazy runtime resolver for JWT signing & verification secret.
// Never uses hardcoded fallback secrets in production.

export function getJwtSecret(): string {
  const secret =
    process.env.JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (secret && secret !== "dummy-service-role-key") {
    return secret;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("CRITICAL: JWT_SECRET environment variable is not configured.");
  }

  return "advice-crm-local-dev-only-secret";
}
