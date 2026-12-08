import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import {
  db,
  tracks,
  subjects,
  topics,
  questions,
  lessons,
  topicStars,
  attemptAnswers,
  testAttempts,
} from "@/db";
import { getCurrentUser } from "@/lib/auth/session";
import { resolveStrictCourse } from "@/lib/course-scope";
import {
  BCOM_FULL_SUBJECTS,
  BSC_FULL_SUBJECTS,
  CMA_FULL_SUBJECTS,
} from "@/db/seed-all-subjects";
import { ensureCma2022BankSeeded } from "@/db/cma-2022/ensure-seeded";

function getCanonicalSubjectNames(slug: string): string[] | null {
  if (slug === "bcom") return BCOM_FULL_SUBJECTS.map((s) => s.name);
  if (slug === "bsc") return BSC_FULL_SUBJECTS.map((s) => s.name);
  if (slug === "cma") return CMA_FULL_SUBJECTS.map((s) => s.name);
  return null;
}

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const url = new URL(req.url);
    const strictCourse = await resolveStrictCourse(user, url.searchParams.get("track"));

    const allTracks = await db.select().from(tracks).orderBy(asc(tracks.id));
    const currentTrack =
      (strictCourse ? allTracks.find((t) => t.id === strictCourse.trackId) : null) ??
      allTracks[0] ??
      null;

    if (!currentTrack) {
      return NextResponse.json({ tracks: [], currentTrack: null, subjects: [] });
    }

    if (currentTrack.slug === "cma") {
      await ensureCma2022BankSeeded();
    }

    const rawTrackSubjects = await db
      .select()
      .from(subjects)
      .where(eq(subjects.trackId, currentTrack.id))
      .orderBy(asc(subjects.semester), asc(subjects.orderIndex));

    const canonicalOrder = getCanonicalSubjectNames(currentTrack.slug);
    const canonicalSet = canonicalOrder ? new Set(canonicalOrder) : null;
    const matchedCanonical = canonicalSet
      ? rawTrackSubjects.filter((s) => canonicalSet.has(s.name))
      : [];
    const trackSubjects =
      canonicalOrder && matchedCanonical.length > 0
        ? matchedCanonical.sort(
            (a, b) => canonicalOrder.indexOf(a.name) - canonicalOrder.indexOf(b.name)
          )
        : rawTrackSubjects;

    const trackTopics = await db
      .select({
        id: topics.id,
        subjectId: topics.subjectId,
        name: topics.name,
        slug: topics.slug,
        isImportant: topics.isImportant,
        importanceScore: topics.importanceScore,
        frequencyScore: topics.frequencyScore,
        sourceUrlsJson: topics.sourceUrlsJson,
        lastUpdatedAt: topics.lastUpdatedAt,
        orderIndex: topics.orderIndex,
      })
      .from(topics)
      .innerJoin(subjects, eq(topics.subjectId, subjects.id))
      .where(eq(subjects.trackId, currentTrack.id))
      .orderBy(asc(topics.orderIndex), asc(topics.id));

    const trackQuestions = await db
      .select({
        id: questions.id,
        subjectId: questions.subjectId,
        topicId: questions.topicId,
        difficulty: questions.difficulty,
        frequencyCount: questions.frequencyCount,
      })
      .from(questions)
      .where(
        and(
          eq(questions.trackId, currentTrack.id),
          eq(questions.isActive, true),
          eq(questions.isOutdated, false)
        )
      );

    const trackLessons = await db
      .select({
        id: lessons.id,
        subjectId: lessons.subjectId,
        topicId: lessons.topicId,
        title: lessons.title,
        durationMins: lessons.durationMins,
      })
      .from(lessons)
      .where(eq(lessons.trackId, currentTrack.id));

    const starredSet = new Set<number>();
    const topicAcc = new Map<number, { correct: number; total: number }>();

    if (user) {
      const stars = await db
        .select({ topicId: topicStars.topicId })
        .from(topicStars)
        .where(eq(topicStars.userId, user.id));
      for (const s of stars) starredSet.add(s.topicId);

      const ans = await db
        .select({
          topicId: questions.topicId,
          isCorrect: attemptAnswers.isCorrect,
        })
        .from(attemptAnswers)
        .innerJoin(testAttempts, eq(attemptAnswers.attemptId, testAttempts.id))
        .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
        .where(eq(testAttempts.userId, user.id));

      for (const a of ans) {
        if (a.isCorrect === null) continue;
        const curr = topicAcc.get(a.topicId) ?? { correct: 0, total: 0 };
        curr.total += 1;
        if (a.isCorrect) curr.correct += 1;
        topicAcc.set(a.topicId, curr);
      }
    }

    const enrichedSubjects = trackSubjects.map((sub) => {
      const subTopics = trackTopics
        .filter((t) => t.subjectId === sub.id)
        .map((t) => {
          const tQs = trackQuestions.filter((q) => q.topicId === t.id);
          const freqTotal = tQs.reduce((sum, q) => sum + q.frequencyCount, 0);
          const acc = topicAcc.get(t.id);
          const lesson = trackLessons.find((l) => l.topicId === t.id) ?? null;

          return {
            ...t,
            questionCount: tQs.length,
            frequencyTotal: freqTotal,
            isImportant: t.isImportant || freqTotal >= 18,
            isStarred: starredSet.has(t.id),
            accuracy: acc && acc.total > 0 ? Math.round((acc.correct / acc.total) * 100) : null,
            lessonId: lesson?.id ?? null,
            lessonTitle: lesson?.title ?? null,
          };
        });

      const subQs = trackQuestions.filter((q) => q.subjectId === sub.id);
      const subLessons = trackLessons.filter((l) => l.subjectId === sub.id);
      const estimatedMins = Math.max(25, subTopics.length * 9);

      return {
        ...sub,
        topicCount: subTopics.length,
        questionCount: subQs.length,
        lessonCount: subLessons.length,
        importantTopicCount: subTopics.filter((t) => t.isImportant || t.isStarred).length,
        estimatedMins,
        topics: subTopics,
      };
    });

    return NextResponse.json({
      isAdmin: user?.role === "admin",
      tracks: allTracks,
      currentTrack,
      subjectCount: enrichedSubjects.length,
      totalTopics: trackTopics.length,
      totalQuestions: trackQuestions.length,
      subjects: enrichedSubjects,
    });
  } catch (err) {
    console.error("Courses GET error:", err);
    return NextResponse.json({ error: "Failed to load course structure" }, { status: 500 });
  }
}
