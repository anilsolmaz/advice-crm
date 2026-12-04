// lib/utils/email.ts
export function isPlaceholderEmail(email?: string | null): boolean {
  if (!email) return true;
  const lower = email.trim().toLowerCase();
  return (
    !lower ||
    lower.endsWith("@advice.internal") ||
    lower.includes("@summer.advice.internal")
  );
}

export function formatDisplayEmail(email?: string | null): string | null {
  return isPlaceholderEmail(email) ? null : email!.trim();
}
