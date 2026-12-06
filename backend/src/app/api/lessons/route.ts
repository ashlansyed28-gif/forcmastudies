import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db, lessons, lessonProgress, subjects, topics, tracks } from "@/db";
import { ensureTrickLessonsForTrack } from "@/db/seed-tricks-lessons";
import { AuthError, requireUser } from "@/lib/auth/session";
import { resolveStrictCourse } from "@/lib/course-scope";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const strictCourse = await resolveStrictCourse(user, url.searchParams.get("track"));
    const trackSlug = strictCourse?.trackSlug || "bcom";

    const [track] = await db
      .select()
      .from(tracks)
      .where(eq(tracks.slug, trackSlug))
      .limit(1);

    if (!track) {
      return NextResponse.json({ lessons: [] });
    }

    await ensureTrickLessonsForTrack(track.id, track.slug).catch(() => {});

    const rows = await db
      .select({
        id: lessons.id,
        title: lessons.title,
        summary: lessons.summary,
        durationMins: lessons.durationMins,
        cardsJson: lessons.cardsJson,
        subjectName: subjects.name,
        topicName: topics.name,
      })
      .from(lessons)
      .innerJoin(subjects, eq(lessons.subjectId, subjects.id))
      .innerJoin(topics, eq(lessons.topicId, topics.id))
      .where(eq(lessons.trackId, track.id))
      .orderBy(asc(lessons.orderIndex), asc(lessons.id));

    const progRows = await db
      .select()
      .from(lessonProgress)
      .where(eq(lessonProgress.userId, user.id));
    const progMap = new Map(progRows.map((p) => [p.lessonId, p]));

    return NextResponse.json({
      trackSlug,
      lessons: rows.map((l) => {
        const prog = progMap.get(l.id);
        return {
          id: l.id,
          title: l.title,
          summary: l.summary,
          durationMins: l.durationMins,
          cardCount: l.cardsJson.length,
          subjectName: l.subjectName,
          topicName: l.topicName,
          currentCard: prog?.currentCard ?? 0,
          completed: Boolean(prog?.completedAt),
        };
      }),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load lessons" }, { status: 500 });
  }
}
