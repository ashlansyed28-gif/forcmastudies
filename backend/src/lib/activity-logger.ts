import { and, eq, gte, sql } from "drizzle-orm";
import {
  db,
  activityLog,
  xpEvents,
  streaks,
  badges,
  userBadges,
} from "@/db";
import {
  DEFAULT_TIMEZONE,
  evaluateStreakUpdate,
  getDateStringInTimeZone,
  type StreakState,
} from "./streak";

export type ActivityEventType =
  | "login"
  | "lesson_started"
  | "lesson_completed"
  | "note_opened"
  | "note_downloaded"
  | "test_started"
  | "test_submitted"
  | "question_answered"
  | "bookmark_added"
  | "bookmark_removed"
  | "retry_attempted"
  | "game_played"
  | "ai_doubt_asked"
  | "work_submitted"
  | "streak_extended"
  | "streak_broken"
  | "badge_earned"
  | "certificate_issued"
  | "course_switched"
  | "level_completed"
  | "pomodoro_completed"
  | "task_completed"
  | "flashcard_review";

export async function logStudentActivity(
  userId: number,
  eventType: ActivityEventType,
  referenceId?: string | null,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  await db.insert(activityLog).values({
    userId,
    eventType,
    referenceId: referenceId ?? null,
    metadataJson: metadata,
  });
}

export async function awardXp(
  userId: number,
  source: string,
  points: number,
  referenceId?: string | null
): Promise<void> {
  if (points <= 0) return;
  await db.insert(xpEvents).values({
    userId,
    source,
    points,
    referenceId: referenceId ?? null,
  });
}

/**
 * Checks whether an action qualifies for daily streak and updates streaks + milestone badges.
 * Qualifying actions:
 * - lesson_completed
 * - test_submitted
 * - game_played
 * - 10 retry_attempted actions in the user's current local day
 */
export async function applyQualifyingActionForStreak(
  userId: number,
  triggerType:
    | "lesson_completed"
    | "test_submitted"
    | "game_played"
    | "retry_attempted"
    | "task_completed"
    | "pomodoro_completed"
    | "flashcard_review",
  timeZone: string = DEFAULT_TIMEZONE
): Promise<{
  qualified: boolean;
  currentStreak: number;
  milestoneReached: number | null;
  freezeAwarded: boolean;
}> {
  const now = new Date();

  if (triggerType === "retry_attempted") {
    // Count retry attempts since start of user's local day (look back 36h then filter by local YYYY-MM-DD)
    const lookback = new Date(now.getTime() - 36 * 60 * 60 * 1000);
    const todayStr = getDateStringInTimeZone(now, timeZone);
    const recentRetries = await db
      .select({ createdAt: activityLog.createdAt })
      .from(activityLog)
      .where(
        and(
          eq(activityLog.userId, userId),
          eq(activityLog.eventType, "retry_attempted"),
          gte(activityLog.createdAt, lookback)
        )
      );

    const todayCount = recentRetries.filter(
      (r) => getDateStringInTimeZone(r.createdAt, timeZone) === todayStr
    ).length;

    if (todayCount < 10) {
      const existing = await db
        .select()
        .from(streaks)
        .where(eq(streaks.userId, userId))
        .limit(1);
      return {
        qualified: false,
        currentStreak: existing[0]?.currentStreak ?? 0,
        milestoneReached: null,
        freezeAwarded: false,
      };
    }
  }

  const rows = await db
    .select()
    .from(streaks)
    .where(eq(streaks.userId, userId))
    .limit(1);

  const current: StreakState = rows[0]
    ? {
        currentStreak: rows[0].currentStreak,
        longestStreak: rows[0].longestStreak,
        lastActiveDate: rows[0].lastActiveDate,
        freezesAvailable: rows[0].freezesAvailable,
        lastFreezeAwardedAtStreak: rows[0].lastFreezeAwardedAtStreak,
      }
    : {
        currentStreak: 0,
        longestStreak: 0,
        lastActiveDate: null,
        freezesAvailable: 0,
        lastFreezeAwardedAtStreak: 0,
      };

  const evaluation = evaluateStreakUpdate(current, now, timeZone);

  if (evaluation.status === "already_active") {
    return {
      qualified: true,
      currentStreak: evaluation.nextState.currentStreak,
      milestoneReached: null,
      freezeAwarded: false,
    };
  }

  await db
    .insert(streaks)
    .values({
      userId,
      currentStreak: evaluation.nextState.currentStreak,
      longestStreak: evaluation.nextState.longestStreak,
      lastActiveDate: evaluation.nextState.lastActiveDate,
      freezesAvailable: evaluation.nextState.freezesAvailable,
      lastFreezeAwardedAtStreak: evaluation.nextState.lastFreezeAwardedAtStreak,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: streaks.userId,
      set: {
        currentStreak: evaluation.nextState.currentStreak,
        longestStreak: evaluation.nextState.longestStreak,
        lastActiveDate: evaluation.nextState.lastActiveDate,
        freezesAvailable: evaluation.nextState.freezesAvailable,
        lastFreezeAwardedAtStreak: evaluation.nextState.lastFreezeAwardedAtStreak,
        updatedAt: now,
      },
    });

  if (evaluation.status === "broken_and_restarted") {
    await logStudentActivity(userId, "streak_broken", null, {
      previousStreak: current.currentStreak,
    });
  }
  await logStudentActivity(userId, "streak_extended", null, {
    currentStreak: evaluation.nextState.currentStreak,
    status: evaluation.status,
    freezeAwarded: evaluation.freezeAwarded,
  });

  if (evaluation.milestoneReached) {
    const milestoneBadge = await db
      .select()
      .from(badges)
      .where(eq(badges.milestoneDays, evaluation.milestoneReached))
      .limit(1);

    if (milestoneBadge.length > 0) {
      const inserted = await db
        .insert(userBadges)
        .values({
          userId,
          badgeId: milestoneBadge[0].id,
        })
        .onConflictDoNothing()
        .returning();

      if (inserted.length > 0) {
        await logStudentActivity(userId, "badge_earned", String(milestoneBadge[0].id), {
          badgeSlug: milestoneBadge[0].slug,
          badgeName: milestoneBadge[0].name,
        });
        await awardXp(userId, "milestone_badge", evaluation.milestoneReached * 5, milestoneBadge[0].slug);
      }
    }
  }

  return {
    qualified: true,
    currentStreak: evaluation.nextState.currentStreak,
    milestoneReached: evaluation.milestoneReached,
    freezeAwarded: evaluation.freezeAwarded,
  };
}

export async function getUserTotalXp(userId: number): Promise<number> {
  const res = await db
    .select({ total: sql<number>`coalesce(sum(${xpEvents.points}), 0)::int` })
    .from(xpEvents)
    .where(eq(xpEvents.userId, userId));
  return res[0]?.total ?? 0;
}
