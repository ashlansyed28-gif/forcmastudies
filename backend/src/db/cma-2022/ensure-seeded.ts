import { and, eq, isNotNull, sql } from "drizzle-orm";
import { db, questions, tracks } from "../index";
import { seedCma2022Papers } from "./seed-cma-papers";

const globalForCmaSeed = globalThis as unknown as {
  __cma2022SeedPromise?: Promise<void>;
  __cma2022SeedVerified?: boolean;
};

/**
 * Runtime self-healing guard for production Postgres/Supabase deployments where
 * `npm run db:seed` was not manually executed on deploy (e.g., Render free plan).
 * Ensures the full 4,201-question Syllabus 2022 CMA bank is populated and 3-Q
 * placeholder shadow topics are consolidated.
 */
export async function ensureCma2022BankSeeded(): Promise<void> {
  if (globalForCmaSeed.__cma2022SeedVerified) return;

  if (!globalForCmaSeed.__cma2022SeedPromise) {
    globalForCmaSeed.__cma2022SeedPromise = (async () => {
      try {
        const [track] = await db
          .select({ id: tracks.id })
          .from(tracks)
          .where(eq(tracks.slug, "cma"))
          .limit(1);

        if (track) {
          const [countRow] = await db
            .select({ count: sql<number>`count(*)::int` })
            .from(questions)
            .where(and(eq(questions.trackId, track.id), isNotNull(questions.paperCode)));

          const currentStructuredCount = Number(countRow?.count ?? 0);
          if (currentStructuredCount >= 3500) {
            globalForCmaSeed.__cma2022SeedVerified = true;
            return;
          }
        }

        await seedCma2022Papers();
        globalForCmaSeed.__cma2022SeedVerified = true;
      } catch (err) {
        globalForCmaSeed.__cma2022SeedPromise = undefined;
        console.error("[ensureCma2022BankSeeded] Auto-seed check failed:", err);
      }
    })();
  }

  return globalForCmaSeed.__cma2022SeedPromise;
}
