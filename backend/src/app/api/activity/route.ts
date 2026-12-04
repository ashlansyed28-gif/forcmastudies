import { NextResponse } from "next/server";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import {
  db,
  activityLog,
  testAttempts,
  attemptAnswers,
  xpEvents,
  lessonProgress,
  lessons,
  notes,
} from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { getDateStringInTimeZone } from "@/lib/streak";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const eventType = url.searchParams.get("type");
    const fromDate = url.searchParams.get("from");
    const toDate = url.searchParams.get("to");
    const limit = Math.min(100, Math.max(10, Number(url.searchParams.get("limit") || 50)));
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const offset = (page - 1) * limit;

    const conditions = [eq(activityLog.userId, user.id)];
    if (eventType && eventType !== "all") {
      conditions.push(eq(activityLog.eventType, eventType));
    }
    if (fromDate) {
      conditions.push(gte(activityLog.createdAt, new Date(`${fromDate}T00:00:00Z`)));
    }
    if (toDate) {
      conditions.push(lte(activityLog.createdAt, new Date(`${toDate}T23:59:59Z`)));
    }

    const events = await db
      .select()
      .from(activityLog)
      .where(and(...conditions))
      .orderBy(desc(activityLog.createdAt))
      .limit(limit)
      .offset(offset);

    // Build 112-day (16-week) heatmap counts in user's timezone
    const since112 = new Date(Date.now() - 112 * 24 * 60 * 60 * 1000);
    const recentLogs = await db
      .select({ createdAt: activityLog.createdAt, eventType: activityLog.eventType })
      .from(activityLog)
      .where(and(eq(activityLog.userId, user.id), gte(activityLog.createdAt, since112)));

    const heatmap: Record<string, number> = {};
    for (const row of recentLogs) {
      const day = getDateStringInTimeZone(row.createdAt, user.timezone);
      heatmap[day] = (heatmap[day] ?? 0) + 1;
    }

    // Weekly summary (last 7 days vs prior 7 days)
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    const weekLogs = recentLogs.filter((r) => r.createdAt >= sevenDaysAgo);
    const studyDays = new Set(
      weekLogs.map((r) => getDateStringInTimeZone(r.createdAt, user.timezone))
    ).size;

    const recentAttempts = await db
      .select()
      .from(testAttempts)
      .where(and(eq(testAttempts.userId, user.id), gte(testAttempts.startedAt, fourteenDaysAgo)))
      .orderBy(desc(testAttempts.startedAt));

    const thisWeekTests = recentAttempts.filter(
      (a) => a.startedAt >= sevenDaysAgo && a.status !== "in_progress"
    );
    const prevWeekTests = recentAttempts.filter(
      (a) => a.startedAt < sevenDaysAgo && a.status !== "in_progress"
    );

    const avgAcc = (list: typeof thisWeekTests) =>
      list.length === 0
        ? null
        : list.reduce((sum, a) => sum + a.accuracy, 0) / list.length;

    const thisAvg = avgAcc(thisWeekTests);
    const prevAvg = avgAcc(prevWeekTests);
    const accuracyChange =
      thisAvg !== null && prevAvg !== null ? Math.round((thisAvg - prevAvg) * 10) / 10 : null;

    const [xpSum] = await db
      .select({ total: sql<number>`coalesce(sum(${xpEvents.points}), 0)::int` })
      .from(xpEvents)
      .where(and(eq(xpEvents.userId, user.id), gte(xpEvents.createdAt, sevenDaysAgo)));

    const [timeSum] = await db
      .select({ sec: sql<number>`coalesce(sum(${attemptAnswers.timeTakenSec}), 0)::int` })
      .from(attemptAnswers)
      .innerJoin(testAttempts, eq(attemptAnswers.attemptId, testAttempts.id))
      .where(
        and(eq(testAttempts.userId, user.id), gte(testAttempts.startedAt, sevenDaysAgo))
      );

    // Resume card: last in-progress test, last lesson, last note
    const [lastInProgressTest] = await db
      .select({ id: testAttempts.id, title: testAttempts.title, endsAt: testAttempts.endsAt })
      .from(testAttempts)
      .where(and(eq(testAttempts.userId, user.id), eq(testAttempts.status, "in_progress")))
      .orderBy(desc(testAttempts.startedAt))
      .limit(1);

    const [lastLesson] = await db
      .select({
        lessonId: lessons.id,
        title: lessons.title,
        currentCard: lessonProgress.currentCard,
      })
      .from(lessonProgress)
      .innerJoin(lessons, eq(lessonProgress.lessonId, lessons.id))
      .where(eq(lessonProgress.userId, user.id))
      .orderBy(desc(lessonProgress.updatedAt))
      .limit(1);

    const [lastNoteEvent] = await db
      .select()
      .from(activityLog)
      .where(and(eq(activityLog.userId, user.id), eq(activityLog.eventType, "note_opened")))
      .orderBy(desc(activityLog.createdAt))
      .limit(1);

    let lastNote: { id: number; title: string } | null = null;
    if (lastNoteEvent?.referenceId) {
      const noteId = Number(lastNoteEvent.referenceId);
      if (Number.isFinite(noteId)) {
        const [n] = await db
          .select({ id: notes.id, title: notes.title })
          .from(notes)
          .where(eq(notes.id, noteId))
          .limit(1);
        lastNote = n ?? null;
      }
    }

    return NextResponse.json({
      events,
      heatmap,
      weeklySummary: {
        studyDays,
        testsTaken: thisWeekTests.length,
        avgAccuracy: thisAvg !== null ? Math.round(thisAvg * 10) / 10 : null,
        accuracyChange,
        xpEarned: xpSum?.total ?? 0,
        minutesSpent: Math.round((timeSum?.sec ?? 0) / 60),
      },
      resume: {
        testInProgress: lastInProgressTest ?? null,
        lastLesson: lastLesson ?? null,
        lastNote,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Activity GET error:", err);
    return NextResponse.json({ error: "Failed to load activity" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const user = await requireUser();
    await db.delete(activityLog).where(eq(activityLog.userId, user.id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to clear activity history" }, { status: 500 });
  }
}
