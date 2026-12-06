import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, subjects, tracks } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { resolveStrictCourse } from "@/lib/course-scope";
import { researchAndRefreshSubject } from "@/lib/research/agent";
import { runScheduledResearchBatch } from "@/lib/research/scheduler";

const syncCooldown = new Map<string, number>();
const COOLDOWN_MS = 90 * 1000;

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => ({}));
    const strictCourse = await resolveStrictCourse(
      user,
      typeof body.track === "string" ? body.track : null
    );
    const trackSlug = strictCourse?.trackSlug || user.trackSlug || "bcom";
    const subjectId = body.subjectId && body.subjectId !== "all" ? Number(body.subjectId) : null;

    const cooldownKey = `${user.id}:${trackSlug}:${subjectId || "all"}`;
    const lastSync = syncCooldown.get(cooldownKey) || 0;
    const now = Date.now();
    if (now - lastSync < COOLDOWN_MS) {
      const waitSec = Math.ceil((COOLDOWN_MS - (now - lastSync)) / 1000);
      return NextResponse.json(
        {
          ok: true,
          cachedCooldown: true,
          questionsAdded: 0,
          message: `Real-time data already synced recently. Fresh check available in ${waitSec}s.`,
        },
        { status: 200 }
      );
    }
    syncCooldown.set(cooldownKey, now);

    if (subjectId && Number.isFinite(subjectId)) {
      const [track] = await db
        .select({ id: tracks.id })
        .from(tracks)
        .where(eq(tracks.slug, trackSlug))
        .limit(1);

      const [sub] = await db
        .select()
        .from(subjects)
        .where(
          track
            ? and(eq(subjects.id, subjectId), eq(subjects.trackId, track.id))
            : eq(subjects.id, subjectId)
        )
        .limit(1);

      if (!sub) {
        return NextResponse.json(
          { error: "Subject does not belong to your active course." },
          { status: 403 }
        );
      }

      const result = await researchAndRefreshSubject(sub.id);
      return NextResponse.json({
        ok: true,
        trackSlug,
        subjectName: sub.name,
        questionsAdded: result.questionsPublished,
        topicsUpdated: result.topicsUpdated,
        alertsCreated: result.alertsCreated,
        searchProvider: result.searchProvider,
        message: `Synced "${sub.name}" via ${result.searchProvider}: ${result.questionsPublished} new verified Q(s) & ${result.alertsCreated} live update(s) added.`,
      });
    }

    const batch = await runScheduledResearchBatch({
      mode: "course",
      trackSlug,
      limit: 2,
    });
    const questionsAdded = batch.results.reduce((s, r) => s + r.questionsPublished, 0);
    const alertsCreated = batch.results.reduce((s, r) => s + r.alertsCreated, 0);

    return NextResponse.json({
      ok: true,
      trackSlug,
      processedSubjects: batch.processed,
      questionsAdded,
      alertsCreated,
      message: `Synced ${batch.processed} ${trackSlug.toUpperCase()} subject(s) from live web research: ${questionsAdded} new verified Q(s), ${alertsCreated} live update(s).`,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Questions refresh error:", err);
    return NextResponse.json({ error: "Could not sync real-time questions right now." }, { status: 500 });
  }
}
