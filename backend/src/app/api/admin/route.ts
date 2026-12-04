import { NextResponse } from "next/server";
import { asc, desc, sql } from "drizzle-orm";
import {
  db,
  tracks,
  subjects,
  topics,
  questions,
  notes,
  lessons,
  careerRoadmaps,
  users,
  testAttempts,
} from "@/db";
import { AuthError, requireAdmin } from "@/lib/auth/session";

export async function GET() {
  try {
    await requireAdmin();

    const [allTracks, allSubjects, allTopics, allQuestions, allNotes, allLessons, allRoadmaps] =
      await Promise.all([
        db.select().from(tracks).orderBy(asc(tracks.id)),
        db.select().from(subjects).orderBy(asc(subjects.trackId), asc(subjects.semester)),
        db.select().from(topics).orderBy(asc(topics.subjectId), asc(topics.orderIndex)),
        db.select().from(questions).orderBy(desc(questions.id)).limit(100),
        db.select().from(notes).orderBy(desc(notes.id)),
        db.select().from(lessons).orderBy(asc(lessons.trackId), asc(lessons.orderIndex)),
        db.select().from(careerRoadmaps).orderBy(asc(careerRoadmaps.trackId)),
      ]);

    const [studentCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users);
    const [attemptStats] = await db
      .select({
        count: sql<number>`count(*)::int`,
        avgAcc: sql<number>`coalesce(round(avg(${testAttempts.accuracy})::numeric, 1), 0)::float`,
      })
      .from(testAttempts);

    return NextResponse.json({
      tracks: allTracks,
      subjects: allSubjects,
      topics: allTopics,
      questions: allQuestions,
      notes: allNotes,
      lessons: allLessons,
      roadmaps: allRoadmaps,
      analytics: {
        totalUsers: studentCount?.count ?? 0,
        totalAttempts: attemptStats?.count ?? 0,
        avgAccuracy: attemptStats?.avgAcc ?? 0,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Admin GET error:", err);
    return NextResponse.json({ error: "Failed to load admin data" }, { status: 500 });
  }
}
