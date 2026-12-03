// lib/config/features.ts
// Feature flags controlling active modules without deleting existing code.

export function isWatOnlyMode(): boolean {
  return (
    process.env.WAT_ONLY_MODE === "true" ||
    process.env.NEXT_PUBLIC_WAT_ONLY_MODE === "true"
  );
}
