import { and, eq, inArray } from "drizzle-orm";
import {
  db,
  testAttempts,
  attemptAnswers,
  questions,
  retryQueue,
  subjects,
  topics,
  bookmarks,
} from "@/db";
import { initialRetryEntry } from "./spaced-repetition";
import { applyQualifyingActionForStreak, awardXp, logStudentActivity } from "./activity-logger";
import { generateAndSaveStudyPlan } from "./study-plan-engine";
import { applyOptionOrder } from "./no-repeat-engine";
import { recordQuestionOutcomes } from "./question-history";

export async function finalizeTestAttempt(
  attemptId: number,
  mode: "submitted" | "auto_submitted",
  timeZone = "Asia/Kolkata"
) {
  const [attempt] = await db
    .select()
    .from(testAttempts)
    .where(eq(testAttempts.id, attemptId))
    .limit(1);

  if (!attempt) return null;
  if (attempt.status !== "in_progress") return attempt;

  const answers = await db
    .select({
      answer: attemptAnswers,
      optionsJson: questions.optionsJson,
      correctIndex: questions.correctIndex,
    })
    .from(attemptAnswers)
    .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
    .where(eq(attemptAnswers.attemptId, attemptId));

  let correctCount = 0;
  const now = new Date();
  const retryDefaults = initialRetryEntry(now);
  const outcomes: Array<{ questionId: number; isCorrect: boolean }> = [];

  for (const row of answers) {
    const displayed = applyOptionOrder(
      row.optionsJson,
      row.correctIndex,
      row.answer.optionOrderJson
    );
    const isCorrect =
      row.answer.chosenIndex !== null && row.answer.chosenIndex === displayed.correctIndex;
    if (isCorrect) correctCount += 1;
    outcomes.push({ questionId: row.answer.questionId, isCorrect });

    await db
      .update(attemptAnswers)
      .set({ isCorrect })
      .where(eq(attemptAnswers.id, row.answer.id));

    // Only logged-in users have a persistent retry_queue; guests get converted on signup
    if (attempt.userId && !isCorrect) {
      const existingRetry = await db
        .select()
        .from(retryQueue)
        .where(
          and(
            eq(retryQueue.userId, attempt.userId),
            eq(retryQueue.questionId, row.answer.questionId)
          )
        )
        .limit(1);

      if (existingRetry.length > 0) {
        await db
          .update(retryQueue)
          .set({
            intervalLevel: 0,
            nextReviewDate: retryDefaults.nextReviewDate,
            lastAttemptedAt: now,
            timesMissed: existingRetry[0].timesMissed + 1,
          })
          .where(eq(retryQueue.id, existingRetry[0].id));
      } else {
        await db.insert(retryQueue).values({
          userId: attempt.userId,
          questionId: row.answer.questionId,
          intervalLevel: retryDefaults.intervalLevel,
          nextReviewDate: retryDefaults.nextReviewDate,
          lastAttemptedAt: now,
          timesMissed: 1,
        });
      }
    }
  }

  const historyMode =
    attempt.configSnapshotJson?.mode === "chapter" ? "chapter" : "mock";
  await recordQuestionOutcomes({
    userId: attempt.userId ?? null,
    guestToken: attempt.guestToken ?? null,
    mode: historyMode,
    outcomes,
  }).catch(() => {});

  const total = attempt.totalQuestions || answers.length || 1;
  const accuracy = Math.round((correctCount / total) * 1000) / 10;

  const [updated] = await db
    .update(testAttempts)
    .set({
      status: mode,
      submittedAt: now,
      score: correctCount,
      accuracy,
    })
    .where(eq(testAttempts.id, attemptId))
    .returning();

  if (attempt.userId) {
    await logStudentActivity(attempt.userId, "test_submitted", String(attempt.id), {
      title: attempt.title,
      score: correctCount,
      totalQuestions: total,
      accuracy,
      mode,
    });
    const xp = Math.max(20, correctCount * 10);
    await awardXp(attempt.userId, "test_completed", xp, String(attempt.id));
    await applyQualifyingActionForStreak(attempt.userId, "test_submitted", timeZone);
    await generateAndSaveStudyPlan(attempt.userId, { timeZone }).catch(() => {});
  }

  return updated;
}

export async function getAttemptResultDetails(attemptId: number, userId: number | null) {
  const [attempt] = await db
    .select()
    .from(testAttempts)
    .where(eq(testAttempts.id, attemptId))
    .limit(1);

  if (!attempt) return null;

  const rows = await db
    .select({
      answer: attemptAnswers,
      question: questions,
      subjectName: subjects.name,
      topicName: topics.name,
    })
    .from(attemptAnswers)
    .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
    .innerJoin(subjects, eq(questions.subjectId, subjects.id))
    .innerJoin(topics, eq(questions.topicId, topics.id))
    .where(eq(attemptAnswers.attemptId, attemptId));

  rows.sort((a, b) => a.answer.orderIndex - b.answer.orderIndex);

  const bookmarkedIds = new Set<number>();
  if (userId && rows.length > 0) {
    const qIds = rows.map((r) => r.question.id);
    const bms = await db
      .select({ questionId: bookmarks.questionId })
      .from(bookmarks)
      .where(and(eq(bookmarks.userId, userId), inArray(bookmarks.questionId, qIds)));
    for (const b of bms) bookmarkedIds.add(b.questionId);
  }

  const topicStatsMap = new Map<
    number,
    { topicId: number; topicName: string; correct: number; total: number; totalSec: number }
  >();

  let totalTimeSec = 0;
  const wrongQuestionIds: number[] = [];

  for (const r of rows) {
    totalTimeSec += r.answer.timeTakenSec;
    if (!r.answer.isCorrect) wrongQuestionIds.push(r.question.id);

    const existing = topicStatsMap.get(r.question.topicId) ?? {
      topicId: r.question.topicId,
      topicName: r.topicName,
      correct: 0,
      total: 0,
      totalSec: 0,
    };
    existing.total += 1;
    existing.totalSec += r.answer.timeTakenSec;
    if (r.answer.isCorrect) existing.correct += 1;
    topicStatsMap.set(r.question.topicId, existing);
  }

  return {
    attempt,
    totalTimeSec,
    avgTimePerQuestionSec: rows.length > 0 ? Math.round(totalTimeSec / rows.length) : 0,
    wrongQuestionIds,
    topicBreakdown: Array.from(topicStatsMap.values()).map((t) => ({
      ...t,
      accuracy: Math.round((t.correct / t.total) * 100),
    })),
    items: rows.map((r) => {
      const displayed = applyOptionOrder(
        r.question.optionsJson,
        r.question.correctIndex,
        r.answer.optionOrderJson
      );
      return {
        questionId: r.question.id,
        text: r.question.text,
        options: displayed.options,
        correctIndex: displayed.correctIndex,
        explanation: r.question.explanation,
        difficulty: r.question.difficulty,
        subjectName: r.subjectName,
        topicName: r.topicName,
        chosenIndex: r.answer.chosenIndex,
        isCorrect: r.answer.isCorrect,
        timeTakenSec: r.answer.timeTakenSec,
        isBookmarked: bookmarkedIds.has(r.question.id),
      };
    }),
  };
}
