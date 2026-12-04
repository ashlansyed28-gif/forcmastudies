import { and, asc, eq } from "drizzle-orm";
import { db, subjects, tracks } from "@/db";
import { researchAndRefreshSubject, type ResearchSubjectResult } from "./agent";

export async function runScheduledResearchBatch({
  mode,
  trackSlug,
  limit = 6,
}: {
  mode: "weekly" | "monthly" | "course" | "all";
  trackSlug?: "bcom" | "bsc" | "cma";
  limit?: number;
}): Promise<{
  mode: string;
  processed: number;
  results: ResearchSubjectResult[];
  failures: Array<{ subjectId: number; subjectName: string; error: string }>;
}> {
  const conditions = [];
  if (trackSlug) {
    const [tr] = await db.select().from(tracks).where(eq(tracks.slug, trackSlug)).limit(1);
    if (tr) conditions.push(eq(subjects.trackId, tr.id));
  }
  if (mode === "weekly") {
    conditions.push(eq(subjects.refreshCadence, "weekly"));
  } else if (mode === "monthly") {
    conditions.push(eq(subjects.refreshCadence, "monthly"));
  }

  const candidateSubjects = await db
    .select()
    .from(subjects)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(subjects.lastResearchedAt), asc(subjects.id))
    .limit(limit);

  const results: ResearchSubjectResult[] = [];
  const failures: Array<{ subjectId: number; subjectName: string; error: string }> = [];

  for (const sub of candidateSubjects) {
    try {
      const res = await researchAndRefreshSubject(sub.id);
      results.push(res);
    } catch (err) {
      failures.push({
        subjectId: sub.id,
        subjectName: sub.name,
        error: err instanceof Error ? err.message : "Unknown failure",
      });
    }
  }

  return {
    mode,
    processed: results.length,
    results,
    failures,
  };
}
