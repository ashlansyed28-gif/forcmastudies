import { NextResponse } from "next/server";
import { and, asc, desc, eq, ilike, or } from "drizzle-orm";
import {
  db,
  tracks,
  subjects,
  topics,
  questions,
  changeAlerts,
  bookmarks,
  topicStars,
  testAttempts,
  attemptAnswers,
} from "@/db";
import { AuthError, getCurrentUser } from "@/lib/auth/session";
import { assertSameCourse } from "@/lib/course-scope";
import { ensureCma2022BankSeeded } from "@/db/cma-2022/ensure-seeded";

export async function GET(
  req: Request,
  context: { params: Promise<{ subjectId: string }> }
) {
  try {
    const user = await getCurrentUser();
    const { subjectId: rawId } = await context.params;
    const subjectId = Number(rawId);
    if (!Number.isFinite(subjectId)) {
      return NextResponse.json({ error: "Invalid subjectId" }, { status: 400 });
    }

    const [subRow] = await db
      .select({ subject: subjects, track: tracks })
      .from(subjects)
      .innerJoin(tracks, eq(subjects.trackId, tracks.id))
      .where(eq(subjects.id, subjectId))
      .limit(1);

    if (!subRow) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    if (user?.trackId) {
      assertSameCourse(user.trackId, subRow.track.id);
    }

    if (subRow.track.slug === "cma") {
      await ensureCma2022BankSeeded();
    }

    const url = new URL(req.url);
    const search = url.searchParams.get("q")?.trim();
    const difficulty = url.searchParams.get("difficulty");
    const topicFilter = url.searchParams.get("topicId");
    const questionType = url.searchParams.get("type");
    const yearTag = url.searchParams.get("year");

    const subTopics = await db
      .select()
      .from(topics)
      .where(eq(topics.subjectId, subjectId))
      .orderBy(desc(topics.importanceScore), desc(topics.frequencyScore), asc(topics.orderIndex));

    const qConditions = [
      eq(questions.subjectId, subjectId),
      eq(questions.isActive, true),
      eq(questions.isOutdated, false),
    ];
    if (difficulty && difficulty !== "all") qConditions.push(eq(questions.difficulty, difficulty));
    if (topicFilter && topicFilter !== "all") qConditions.push(eq(questions.topicId, Number(topicFilter)));
    if (questionType && questionType !== "all") qConditions.push(eq(questions.questionType, questionType));
    if (yearTag && yearTag !== "all") qConditions.push(eq(questions.yearTag, yearTag));
    if (search) {
      qConditions.push(or(ilike(questions.text, `%${search}%`), ilike(questions.explanation, `%${search}%`))!);
    }

    const subQuestions = await db
      .select({
        id: questions.id,
        topicId: questions.topicId,
        topicName: topics.name,
        text: questions.text,
        questionType: questions.questionType,
        options: questions.optionsJson,
        correctIndex: questions.correctIndex,
        modelAnswer: questions.modelAnswer,
        explanation: questions.explanation,
        difficulty: questions.difficulty,
        yearTag: questions.yearTag,
        frequencyCount: questions.frequencyCount,
        isAiGenerated: questions.isAiGenerated,
        verified: questions.verified,
        topperTip: questions.topperTip,
        sourceUrl: questions.sourceUrl,
        sourceName: questions.sourceName,
        asOfDate: questions.asOfDate,
        effectiveDate: questions.effectiveDate,
        isNewThisWeek: questions.isNewThisWeek,
      })
      .from(questions)
      .innerJoin(topics, eq(questions.topicId, topics.id))
      .where(and(...qConditions))
      .orderBy(desc(questions.frequencyCount), desc(questions.id))
      .limit(100);

    const updates = await db
      .select()
      .from(changeAlerts)
      .where(
        and(
          eq(changeAlerts.status, "published"),
          or(
            eq(changeAlerts.subjectId, subjectId),
            eq(changeAlerts.trackSlug, subRow.track.slug)
          )
        )
      )
      .orderBy(desc(changeAlerts.createdAt))
      .limit(10);

    const bookmarkedIds = new Set<number>();
    const starredTopicIds = new Set<number>();
    const topicAcc = new Map<number, { correct: number; total: number }>();

    if (user) {
      const [bms, stars, ans] = await Promise.all([
        db.select({ questionId: bookmarks.questionId }).from(bookmarks).where(eq(bookmarks.userId, user.id)),
        db.select({ topicId: topicStars.topicId }).from(topicStars).where(eq(topicStars.userId, user.id)),
        db
          .select({ topicId: questions.topicId, isCorrect: attemptAnswers.isCorrect })
          .from(attemptAnswers)
          .innerJoin(testAttempts, eq(attemptAnswers.attemptId, testAttempts.id))
          .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
          .where(and(eq(testAttempts.userId, user.id), eq(questions.subjectId, subjectId))),
      ]);

      for (const b of bms) bookmarkedIds.add(b.questionId);
      for (const s of stars) starredTopicIds.add(s.topicId);
      for (const a of ans) {
        if (a.isCorrect === null) continue;
        const curr = topicAcc.get(a.topicId) ?? { correct: 0, total: 0 };
        curr.total += 1;
        if (a.isCorrect) curr.correct += 1;
        topicAcc.set(a.topicId, curr);
      }
    }

    return NextResponse.json({
      isAdmin: user?.role === "admin",
      track: subRow.track,
      subject: subRow.subject,
      topics: subTopics.map((t) => {
        const acc = topicAcc.get(t.id);
        return {
          ...t,
          isStarred: starredTopicIds.has(t.id),
          accuracy: acc && acc.total > 0 ? Math.round((acc.correct / acc.total) * 100) : null,
        };
      }),
      questions: subQuestions.map((q) => ({
        ...q,
        isBookmarked: bookmarkedIds.has(q.id),
      })),
      updates: updates.sort((a, b) => Number(b.subjectId === subjectId) - Number(a.subjectId === subjectId)),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Subject detail GET error:", err);
    return NextResponse.json({ error: "Failed to load subject" }, { status: 500 });
  }
}
