import { eq } from "drizzle-orm";
import { db, tracks } from "@/db";
import { AuthError, type AuthUser } from "@/lib/auth/session";

export type CourseSlug = "bcom" | "bsc" | "cma";

export interface ScopedCourse {
  trackId: number;
  trackSlug: CourseSlug;
  trackName: string;
}

/**
 * Pure guard enforcing that a user may only access resources belonging to their active course.
 */
export function assertSameCourse(
  userTrackId: number | null | undefined,
  resourceTrackId: number | null | undefined
): void {
  if (!userTrackId || !resourceTrackId || userTrackId !== resourceTrackId) {
    throw new AuthError(
      "Cross-course access blocked. Switch your active course in Settings to view this track.",
      403
    );
  }
}

/**
 * Resolves the effective course strictly from the authenticated user's profile (`user.trackId`).
 * Query parameters from the client cannot bypass an authenticated student's active course.
 */
export async function resolveStrictCourse(
  user: AuthUser | null,
  unauthFallbackSlug?: string | null
): Promise<ScopedCourse | null> {
  if (user && user.trackId) {
    const [row] = await db
      .select()
      .from(tracks)
      .where(eq(tracks.id, user.trackId))
      .limit(1);

    if (row) {
      return {
        trackId: row.id,
        trackSlug: row.slug as CourseSlug,
        trackName: row.name,
      };
    }
  }

  // Fallback for unauthenticated public landing previews only
  const slug =
    unauthFallbackSlug === "bsc" || unauthFallbackSlug === "cma" ? unauthFallbackSlug : "bcom";
  const [fallbackRow] = await db
    .select()
    .from(tracks)
    .where(eq(tracks.slug, slug))
    .limit(1);

  if (!fallbackRow) return null;
  return {
    trackId: fallbackRow.id,
    trackSlug: fallbackRow.slug as CourseSlug,
    trackName: fallbackRow.name,
  };
}
