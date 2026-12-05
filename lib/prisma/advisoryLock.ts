// lib/prisma/advisoryLock.ts
import type { Prisma } from "@prisma/client";

export async function acquireTxLock(
  tx: Prisma.TransactionClient,
  lockKey: string,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
}
