import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  tracks,
  users,
  testAttempts,
  userLevelProgress,
  studyTasks,
  flashcards,
} from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { logStudentActivity } from "@/lib/activity-logger";

const switchCourseSchema = z.object({
  trackSlug: z.enum(["bcom", "bsc", "cma"]),
  semester: z.coerce.number().int().min(1).max(6).optional(),
  confirmSwitch: z.literal(true),
});

export async function GET() {
  try {
    const user = await requireUser();
    const allTracks = await db.select().from(tracks);

    // Report saved progress per course so user sees nothing is lost when switching
    const summaries = await Promise.all(
      allTracks.map(async (t) => {
        const [testsRow] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(testAttempts)
          .where(and(eq(testAttempts.userId, user.id), eq(testAttempts.trackId, t.id)));

        const [levelsRow] = await db
          .select({
            stars: sql<number>`coalesce(sum(${userLevelProgress.bestStars}), 0)::int`,
            completed: sql<number>`count(*)::int`,
          })
          .from(userLevelProgress)
          .where(and(eq(userLevelProgress.userId, user.id), eq(userLevelProgress.trackId, t.id)));

        const [tasksRow] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(studyTasks)
          .where(and(eq(studyTasks.userId, user.id), eq(studyTasks.trackId, t.id)));

        const [cardsRow] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(flashcards)
          .where(and(eq(flashcards.userId, user.id), eq(flashcards.trackId, t.id)));

        return {
          id: t.id,
          slug: t.slug,
          name: t.name,
          description: t.description,
          isActive: user.trackId === t.id,
          savedProgress: {
            testsAttempted: testsRow?.count ?? 0,
            levelStars: levelsRow?.stars ?? 0,
            levelsCompleted: levelsRow?.completed ?? 0,
            tasksCount: tasksRow?.count ?? 0,
            flashcardsCount: cardsRow?.count ?? 0,
          },
        };
      })
    );

    return NextResponse.json({
      activeTrackId: user.trackId,
      activeTrackSlug: user.trackSlug,
      semester: user.semester,
      courses: summaries,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load course details" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = switchCourseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please confirm course switch with a valid course (bcom/bsc/cma)." },
        { status: 400 }
      );
    }

    const [targetTrack] = await db
      .select()
      .from(tracks)
      .where(eq(tracks.slug, parsed.data.trackSlug))
      .limit(1);

    if (!targetTrack) {
      return NextResponse.json({ error: "Target course not found" }, { status: 404 });
    }

    await db
      .update(users)
      .set({
        trackId: targetTrack.id,
        semester: parsed.data.semester ?? user.semester ?? 1,
        subjectsJson: [],
        onboardingCompleted: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    await logStudentActivity(user.id, "course_switched", String(targetTrack.id), {
      fromTrackSlug: user.trackSlug,
      toTrackSlug: targetTrack.slug,
      semester: parsed.data.semester ?? user.semester ?? 1,
    });

    return NextResponse.json({
      ok: true,
      trackId: targetTrack.id,
      trackSlug: targetTrack.slug,
      trackName: targetTrack.name,
      semester: parsed.data.semester ?? user.semester ?? 1,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to switch course" }, { status: 500 });
  }
}
