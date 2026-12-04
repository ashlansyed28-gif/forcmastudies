import { NextResponse } from "next/server";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import {
  db,
  streaks,
  userBadges,
  badges,
  testAttempts,
  attemptAnswers,
  questions,
  topics,
  retryQueue,
  lessonProgress,
  lessons,
  activityLog,
  notes,
  subjects,
  streakShares,
  subjectExamDates,
  studyTasks,
  userNotifications,
} from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { getUserTotalXp } from "@/lib/activity-logger";
import {
  getDateStringInTimeZone,
  getEffectiveDisplayStreak,
  getSecondsUntilMidnightInTimeZone,
} from "@/lib/streak";

export async function GET() {
  try {
    const user = await requireUser();
    const now = new Date();

    const [streakRow] = await db
      .select()
      .from(streaks)
      .where(eq(streaks.userId, user.id))
      .limit(1);

    const effectiveStreak = streakRow
      ? getEffectiveDisplayStreak(
          {
            currentStreak: streakRow.currentStreak,
            longestStreak: streakRow.longestStreak,
            lastActiveDate: streakRow.lastActiveDate,
            freezesAvailable: streakRow.freezesAvailable,
            lastFreezeAwardedAtStreak: streakRow.lastFreezeAwardedAtStreak,
          },
          now,
          user.timezone
        )
      : 0;

    const todayStr = getDateStringInTimeZone(now, user.timezone);
    const activeToday = streakRow?.lastActiveDate === todayStr;
    const secondsUntilMidnight = getSecondsUntilMidnightInTimeZone(now, user.timezone);

    const totalXp = await getUserTotalXp(user.id);

    const earnedBadges = await db
      .select({
        id: badges.id,
        slug: badges.slug,
        name: badges.name,
        description: badges.description,
        icon: badges.icon,
        awardedAt: userBadges.awardedAt,
      })
      .from(userBadges)
      .innerJoin(badges, eq(userBadges.badgeId, badges.id))
      .where(eq(userBadges.userId, user.id))
      .orderBy(desc(userBadges.awardedAt));

    const activeTrackId = user.trackId || 1;

    const recentTests = await db
      .select({
        id: testAttempts.id,
        title: testAttempts.title,
        score: testAttempts.score,
        totalQuestions: testAttempts.totalQuestions,
        accuracy: testAttempts.accuracy,
        status: testAttempts.status,
        submittedAt: testAttempts.submittedAt,
        startedAt: testAttempts.startedAt,
      })
      .from(testAttempts)
      .where(and(eq(testAttempts.userId, user.id), eq(testAttempts.trackId, activeTrackId)))
      .orderBy(desc(testAttempts.startedAt))
      .limit(5);

    // Weak topics computed from user's course-scoped attempt_answers
    const answerHistory = await db
      .select({
        topicId: topics.id,
        topicName: topics.name,
        isCorrect: attemptAnswers.isCorrect,
      })
      .from(attemptAnswers)
      .innerJoin(testAttempts, eq(attemptAnswers.attemptId, testAttempts.id))
      .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
      .innerJoin(topics, eq(questions.topicId, topics.id))
      .where(and(eq(testAttempts.userId, user.id), eq(questions.trackId, activeTrackId)));

    const topicAccMap = new Map<
      number,
      { topicId: number; topicName: string; correct: number; total: number }
    >();
    for (const row of answerHistory) {
      if (row.isCorrect === null) continue;
      const item = topicAccMap.get(row.topicId) ?? {
        topicId: row.topicId,
        topicName: row.topicName,
        correct: 0,
        total: 0,
      };
      item.total += 1;
      if (row.isCorrect) item.correct += 1;
      topicAccMap.set(row.topicId, item);
    }

    const weakTopics = Array.from(topicAccMap.values())
      .map((t) => ({
        ...t,
        accuracy: Math.round((t.correct / t.total) * 100),
      }))
      .filter((t) => t.accuracy < 75)
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 4);

    const [dueRetryCountRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(retryQueue)
      .innerJoin(questions, eq(retryQueue.questionId, questions.id))
      .where(
        and(
          eq(retryQueue.userId, user.id),
          eq(questions.trackId, activeTrackId),
          lte(retryQueue.nextReviewDate, now)
        )
      );

    const dueRetryCount = dueRetryCountRow?.count ?? 0;

    // Resume card (course-scoped)
    const [inProgressTest] = await db
      .select({ id: testAttempts.id, title: testAttempts.title, endsAt: testAttempts.endsAt })
      .from(testAttempts)
      .where(
        and(
          eq(testAttempts.userId, user.id),
          eq(testAttempts.trackId, activeTrackId),
          eq(testAttempts.status, "in_progress")
        )
      )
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
      .where(and(eq(lessonProgress.userId, user.id), eq(lessons.trackId, activeTrackId)))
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
      const nId = Number(lastNoteEvent.referenceId);
      if (Number.isFinite(nId)) {
        const [n] = await db
          .select({ id: notes.id, title: notes.title })
          .from(notes)
          .where(eq(notes.id, nId))
          .limit(1);
        lastNote = n ?? null;
      }
    }

    const [shareRow] = await db
      .select()
      .from(streakShares)
      .where(eq(streakShares.userId, user.id))
      .limit(1);

    // 30-day mini calendar for streak modal
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const recentLogs = await db
      .select({ createdAt: activityLog.createdAt })
      .from(activityLog)
      .where(and(eq(activityLog.userId, user.id), gte(activityLog.createdAt, thirtyDaysAgo)));
    const activeDates = Array.from(
      new Set(recentLogs.map((r) => getDateStringInTimeZone(r.createdAt, user.timezone)))
    );

    // Today's recommended task
    let todayTask = {
      title: "Take a 10-minute Mock Test",
      description: "Complete 1 timed mock test today to keep your streak alive.",
      href: "/tests",
      cta: "Start Mock Test",
    };
    if (dueRetryCount > 0) {
      todayTask = {
        title: `Clear ${dueRetryCount} Due Mistake${dueRetryCount > 1 ? "s" : ""}`,
        description: "Spaced repetition review ready! Attempt 10 retry questions or a quick test.",
        href: "/retry",
        cta: "Review Mistakes",
      };
    } else if (weakTopics.length > 0) {
      todayTask = {
        title: `Focus on ${weakTopics[0].topicName}`,
        description: `Your accuracy here is ${weakTopics[0].accuracy}%. Practice targeted questions.`,
        href: `/questions?topicId=${weakTopics[0].topicId}`,
        cta: "Practice Topic",
      };
    }

    // Subject exam countdowns + due tasks + unread notifications for dashboard widget
    const examDateRows = await db
      .select({
        subjectId: subjects.id,
        subjectName: subjects.name,
        examDate: subjectExamDates.examDate,
      })
      .from(subjectExamDates)
      .innerJoin(subjects, eq(subjectExamDates.subjectId, subjects.id))
      .where(
        and(
          eq(subjectExamDates.userId, user.id),
          eq(subjectExamDates.trackId, activeTrackId)
        )
      );

    const examCountdowns = examDateRows
      .map((e) => {
        const diffDays = Math.ceil(
          (new Date(e.examDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        );
        return { ...e, daysLeft: diffDays };
      })
      .filter((e) => e.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 4);

    const [dueTasksRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(studyTasks)
      .where(
        and(
          eq(studyTasks.userId, user.id),
          eq(studyTasks.trackId, activeTrackId),
          sql`${studyTasks.status} != 'done'`
        )
      );

    const [unreadNotifRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(userNotifications)
      .where(and(eq(userNotifications.userId, user.id), eq(userNotifications.isRead, false)));

    return NextResponse.json({
      user: {
        nickname: user.nickname || "Student",
        avatarId: user.avatarId,
        trackSlug: user.trackSlug || "bcom",
        semester: user.semester || 1,
        examDate: user.examDate,
        referralCode: user.referralCode,
      },
      examCountdowns,
      pendingTasksCount: dueTasksRow?.count ?? 0,
      unreadNotificationsCount: unreadNotifRow?.count ?? 0,
      streak: {
        current: effectiveStreak,
        longest: streakRow?.longestStreak ?? 0,
        freezes: streakRow?.freezesAvailable ?? 0,
        activeToday,
        secondsUntilMidnight,
        activeDates,
      },
      totalXp,
      badges: earnedBadges,
      dueRetryCount,
      weakTopics,
      recentTests,
      todayTask,
      resume: {
        inProgressTest: inProgressTest ?? null,
        lastLesson: lastLesson ?? null,
        lastNote,
      },
      streakShare: shareRow ?? null,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Dashboard error:", err);
    return NextResponse.json({ error: "Failed to load dashboard" }, { status: 500 });
  }
}
