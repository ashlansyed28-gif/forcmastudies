import { NextResponse } from "next/server";
import { and, asc, eq, gte, sql } from "drizzle-orm";
import {
  db,
  testAttempts,
  attemptAnswers,
  questions,
  subjects,
  topics,
  pomodoroSessions,
  studyTasks,
  xpEvents,
  userLevelProgress,
} from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;

    const attempts = await db
      .select({
        id: testAttempts.id,
        title: testAttempts.title,
        accuracy: testAttempts.accuracy,
        score: testAttempts.score,
        totalQuestions: testAttempts.totalQuestions,
        startedAt: testAttempts.startedAt,
        status: testAttempts.status,
      })
      .from(testAttempts)
      .where(and(eq(testAttempts.userId, user.id), eq(testAttempts.trackId, activeTrackId)))
      .orderBy(asc(testAttempts.startedAt));

    const completed = attempts.filter((a) => a.status !== "in_progress");

    const answerRows = await db
      .select({
        subjectName: subjects.name,
        topicName: topics.name,
        isCorrect: attemptAnswers.isCorrect,
        timeTakenSec: attemptAnswers.timeTakenSec,
      })
      .from(attemptAnswers)
      .innerJoin(testAttempts, eq(attemptAnswers.attemptId, testAttempts.id))
      .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .innerJoin(topics, eq(questions.topicId, topics.id))
      .where(
        and(
          eq(testAttempts.userId, user.id),
          eq(questions.trackId, activeTrackId)
        )
      );

    const topicMap = new Map<
      string,
      { topicName: string; correct: number; total: number; totalSec: number }
    >();
    const subjectMap = new Map<
      string,
      { subjectName: string; correct: number; total: number; totalSec: number }
    >();

    for (const r of answerRows) {
      if (r.isCorrect === null) continue;
      const item = topicMap.get(r.topicName) ?? {
        topicName: r.topicName,
        correct: 0,
        total: 0,
        totalSec: 0,
      };
      item.total += 1;
      item.totalSec += r.timeTakenSec;
      if (r.isCorrect) item.correct += 1;
      topicMap.set(r.topicName, item);

      const sItem = subjectMap.get(r.subjectName) ?? {
        subjectName: r.subjectName,
        correct: 0,
        total: 0,
        totalSec: 0,
      };
      sItem.total += 1;
      sItem.totalSec += r.timeTakenSec;
      if (r.isCorrect) sItem.correct += 1;
      subjectMap.set(r.subjectName, sItem);
    }

    const topicMastery = Array.from(topicMap.values())
      .map((t) => ({
        topicName: t.topicName,
        accuracy: Math.round((t.correct / t.total) * 100),
        avgTimeSec: Math.round(t.totalSec / t.total),
        attempts: t.total,
      }))
      .sort((a, b) => b.accuracy - a.accuracy);

    const subjectMastery = Array.from(subjectMap.values())
      .map((s) => ({
        subjectName: s.subjectName,
        accuracy: Math.round((s.correct / s.total) * 100),
        avgTimeSec: Math.round(s.totalSec / s.total),
        attempts: s.total,
      }))
      .sort((a, b) => b.accuracy - a.accuracy);

    const avgTimeSec =
      answerRows.length > 0
        ? Math.round(
            answerRows.reduce((sum, r) => sum + r.timeTakenSec, 0) / answerRows.length
          )
        : 0;

    // Weekly activity stats for Weekly Progress Report
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [focusRow] = await db
      .select({
        totalMinutes: sql<number>`coalesce(sum(${pomodoroSessions.durationMins}), 0)::int`,
        sessions: sql<number>`count(*)::int`,
      })
      .from(pomodoroSessions)
      .where(
        and(
          eq(pomodoroSessions.userId, user.id),
          eq(pomodoroSessions.trackId, activeTrackId),
          gte(pomodoroSessions.completedAt, sevenDaysAgo)
        )
      );

    const [tasksRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(studyTasks)
      .where(
        and(
          eq(studyTasks.userId, user.id),
          eq(studyTasks.trackId, activeTrackId),
          eq(studyTasks.status, "done"),
          gte(studyTasks.completedAt, sevenDaysAgo)
        )
      );

    const [weeklyXpRow] = await db
      .select({ points: sql<number>`coalesce(sum(${xpEvents.points}), 0)::int` })
      .from(xpEvents)
      .where(and(eq(xpEvents.userId, user.id), gte(xpEvents.createdAt, sevenDaysAgo)));

    const [starsRow] = await db
      .select({ stars: sql<number>`coalesce(sum(${userLevelProgress.bestStars}), 0)::int` })
      .from(userLevelProgress)
      .where(and(eq(userLevelProgress.userId, user.id), eq(userLevelProgress.trackId, activeTrackId)));

    return NextResponse.json({
      trackSlug: user.trackSlug || "bcom",
      scoreTrend: completed.slice(-12).map((a) => ({
        id: a.id,
        label: new Date(a.startedAt).toLocaleDateString("en-IN", {
          month: "short",
          day: "numeric",
        }),
        title: a.title,
        accuracy: a.accuracy,
      })),
      topicMastery,
      subjectMastery,
      strengths: topicMastery.filter((t) => t.accuracy >= 75).slice(0, 5),
      weaknesses: [...topicMastery].filter((t) => t.accuracy < 75).reverse().slice(0, 5),
      timeManagement: {
        avgTimePerQuestionSec: avgTimeSec,
        totalQuestionsAnswered: answerRows.length,
        testsCompleted: completed.length,
        weeklyFocusMinutes: focusRow?.totalMinutes ?? 0,
        weeklyFocusSessions: focusRow?.sessions ?? 0,
      },
      weeklyReport: {
        testsCompletedThisWeek: completed.filter((t) => new Date(t.startedAt) >= sevenDaysAgo).length,
        tasksDoneThisWeek: tasksRow?.count ?? 0,
        focusMinutesThisWeek: focusRow?.totalMinutes ?? 0,
        weeklyXp: weeklyXpRow?.points ?? 0,
        totalWorldStars: starsRow?.stars ?? 0,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load analytics" }, { status: 500 });
  }
}
