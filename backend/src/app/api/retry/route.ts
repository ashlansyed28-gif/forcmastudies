import { NextResponse } from "next/server";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { db, retryQueue, questions, subjects, topics, activityLog } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { computeNextReview } from "@/lib/spaced-repetition";
import {
  applyQualifyingActionForStreak,
  awardXp,
  logStudentActivity,
} from "@/lib/activity-logger";
import { getDateStringInTimeZone } from "@/lib/streak";

export async function GET() {
  try {
    const user = await requireUser();
    const now = new Date();

    const dueItems = await db
      .select({
        retryId: retryQueue.id,
        intervalLevel: retryQueue.intervalLevel,
        nextReviewDate: retryQueue.nextReviewDate,
        timesMissed: retryQueue.timesMissed,
        questionId: questions.id,
        text: questions.text,
        options: questions.optionsJson,
        explanation: questions.explanation,
        difficulty: questions.difficulty,
        subjectName: subjects.name,
        topicName: topics.name,
      })
      .from(retryQueue)
      .innerJoin(questions, eq(retryQueue.questionId, questions.id))
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .innerJoin(topics, eq(questions.topicId, topics.id))
      .where(
        and(
          eq(retryQueue.userId, user.id),
          lte(retryQueue.nextReviewDate, now),
          ...(user.trackId ? [eq(questions.trackId, user.trackId)] : [])
        )
      )
      .orderBy(asc(retryQueue.nextReviewDate));

    const allQueue = await db
      .select({ id: retryQueue.id, nextReviewDate: retryQueue.nextReviewDate })
      .from(retryQueue)
      .innerJoin(questions, eq(retryQueue.questionId, questions.id))
      .where(
        and(
          eq(retryQueue.userId, user.id),
          ...(user.trackId ? [eq(questions.trackId, user.trackId)] : [])
        )
      );

    // Count retry attempts done today toward the 10-question streak rule
    const lookback = new Date(now.getTime() - 36 * 60 * 60 * 1000);
    const todayStr = getDateStringInTimeZone(now, user.timezone);
    const recentRetries = await db
      .select({ createdAt: activityLog.createdAt })
      .from(activityLog)
      .where(
        and(
          eq(activityLog.userId, user.id),
          eq(activityLog.eventType, "retry_attempted"),
          gte(activityLog.createdAt, lookback)
        )
      );
    const todayRetryCount = recentRetries.filter(
      (r) => getDateStringInTimeZone(r.createdAt, user.timezone) === todayStr
    ).length;

    return NextResponse.json({
      dueItems,
      totalInQueue: allQueue.length,
      upcomingCount: allQueue.length - dueItems.length,
      todayRetryCount,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Retry GET error:", err);
    return NextResponse.json({ error: "Failed to load retry queue" }, { status: 500 });
  }
}

const attemptSchema = z.object({
  retryId: z.coerce.number().int().positive(),
  chosenIndex: z.coerce.number().int().min(0).max(3),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = attemptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid retry submission" }, { status: 400 });
    }

    const [item] = await db
      .select({
        retry: retryQueue,
        correctIndex: questions.correctIndex,
        explanation: questions.explanation,
      })
      .from(retryQueue)
      .innerJoin(questions, eq(retryQueue.questionId, questions.id))
      .where(and(eq(retryQueue.id, parsed.data.retryId), eq(retryQueue.userId, user.id)))
      .limit(1);

    if (!item) {
      return NextResponse.json({ error: "Retry item not found" }, { status: 404 });
    }

    const isCorrect = parsed.data.chosenIndex === item.correctIndex;
    const now = new Date();
    const next = computeNextReview(item.retry.intervalLevel, isCorrect, now);

    if (next.shouldRemoveFromQueue) {
      await db.delete(retryQueue).where(eq(retryQueue.id, item.retry.id));
    } else {
      await db
        .update(retryQueue)
        .set({
          intervalLevel: next.nextIntervalLevel,
          nextReviewDate: next.nextReviewDate,
          lastAttemptedAt: now,
          timesMissed: isCorrect ? item.retry.timesMissed : item.retry.timesMissed + 1,
        })
        .where(eq(retryQueue.id, item.retry.id));
    }

    await logStudentActivity(user.id, "retry_attempted", String(item.retry.questionId), {
      isCorrect,
      nextIntervalDays: next.intervalDays,
      mastered: next.shouldRemoveFromQueue,
    });

    if (isCorrect) {
      await awardXp(user.id, "retry_correct", 10, String(item.retry.questionId));
    }

    const streakResult = await applyQualifyingActionForStreak(
      user.id,
      "retry_attempted",
      user.timezone
    );

    return NextResponse.json({
      isCorrect,
      correctIndex: item.correctIndex,
      explanation: item.explanation,
      nextIntervalDays: next.intervalDays,
      mastered: next.shouldRemoveFromQueue,
      streakResult,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Retry POST error:", err);
    return NextResponse.json({ error: "Failed to record retry" }, { status: 500 });
  }
}
