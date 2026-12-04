import { eq } from "drizzle-orm";
import { db, loginAttempts } from "@/db";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 5;

export async function checkLoginRateLimit(identifier: string): Promise<{
  allowed: boolean;
  retryAfterSeconds: number;
}> {
  const key = identifier.toLowerCase().trim();
  const rows = await db
    .select()
    .from(loginAttempts)
    .where(eq(loginAttempts.identifier, key))
    .limit(1);

  if (rows.length === 0) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const record = rows[0];
  if (record.lockedUntil && record.lockedUntil > new Date()) {
    const retryAfterSeconds = Math.ceil(
      (record.lockedUntil.getTime() - Date.now()) / 1000
    );
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export async function recordFailedLogin(identifier: string): Promise<{
  locked: boolean;
  remainingAttempts: number;
}> {
  const key = identifier.toLowerCase().trim();
  const now = new Date();
  const existing = await db
    .select()
    .from(loginAttempts)
    .where(eq(loginAttempts.identifier, key))
    .limit(1);

  let nextCount = 1;
  if (existing.length > 0) {
    const prev = existing[0];
    // Reset window if previous attempt was over 15 minutes ago and not currently locked
    const windowExpired = now.getTime() - prev.lastAttemptAt.getTime() > 15 * 60 * 1000;
    nextCount = windowExpired ? 1 : prev.failedCount + 1;
  }

  const shouldLock = nextCount >= MAX_FAILED_ATTEMPTS;
  const lockedUntil = shouldLock
    ? new Date(now.getTime() + LOCKOUT_MINUTES * 60 * 1000)
    : null;

  await db
    .insert(loginAttempts)
    .values({
      identifier: key,
      failedCount: nextCount,
      lockedUntil,
      lastAttemptAt: now,
    })
    .onConflictDoUpdate({
      target: loginAttempts.identifier,
      set: {
        failedCount: nextCount,
        lockedUntil,
        lastAttemptAt: now,
      },
    });

  return {
    locked: shouldLock,
    remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - nextCount),
  };
}

export async function clearLoginFailures(identifier: string): Promise<void> {
  const key = identifier.toLowerCase().trim();
  await db.delete(loginAttempts).where(eq(loginAttempts.identifier, key));
}
