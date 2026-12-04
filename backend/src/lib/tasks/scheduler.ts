import { and, eq, gte, isNull, lte, ne } from "drizzle-orm";
import {
  db,
  studyTasks,
  userNotifications,
  users,
  userSettings,
  streaks,
  retryQueue,
  questions,
} from "@/db";
import { getDateStringInTimeZone } from "@/lib/streak";
import { sendStudyNotificationEmail } from "@/lib/mail";

/**
 * Pure helper: determines whether a task reminder is due at `now` given `dueAt`
 * and `remindBeforeMins` (0 = at due time, 10 = 10 min before, 60 = 1 hour before, 1440 = 1 day before).
 */
export function isTaskReminderDue(
  dueAt: Date,
  remindBeforeMins: number,
  alreadySentAt: Date | null,
  now: Date = new Date()
): boolean {
  if (alreadySentAt) return false;
  const triggerAtMs = dueAt.getTime() - Math.max(0, remindBeforeMins) * 60_000;
  return now.getTime() >= triggerAtMs;
}

/**
 * Computes next due date for a completed repeating task (daily / weekly) in Asia/Kolkata (or user TZ).
 */
export function computeNextRecurringDueDate(
  currentDueAt: Date,
  repeatRule: string
): Date | null {
  if (repeatRule === "daily") {
    return new Date(currentDueAt.getTime() + 24 * 60 * 60 * 1000);
  }
  if (repeatRule === "weekly") {
    return new Date(currentDueAt.getTime() + 7 * 24 * 60 * 60 * 1000);
  }
  return null;
}

/**
 * Creates 1-day, 3-day, and 7-day revision reminder schedules for newly missed items if requested.
 */
export function getRevisionReminderOffsetsDays(): number[] {
  return [1, 3, 7];
}

export async function runReminderSchedulerCycle(options: {
  onlyUserId?: number;
  now?: Date;
} = {}) {
  const now = options.now ?? new Date();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  let taskRemindersSent = 0;
  let studyNudgesSent = 0;
  let revisionRemindersSent = 0;
  let emailsDispatched = 0;

  // 1. Pending Task Reminders
  const candidateTasks = await db
    .select({
      task: studyTasks,
      email: users.email,
      emailOptIn: userSettings.emailRemindersOptIn,
    })
    .from(studyTasks)
    .innerJoin(users, eq(studyTasks.userId, users.id))
    .leftJoin(userSettings, eq(users.id, userSettings.userId))
    .where(
      and(
        ne(studyTasks.status, "done"),
        isNull(studyTasks.reminderSentAt),
        ...(options.onlyUserId ? [eq(studyTasks.userId, options.onlyUserId)] : [])
      )
    );

  for (const row of candidateTasks) {
    const t = row.task;
    if (!isTaskReminderDue(t.dueAt, t.remindBeforeMins, t.reminderSentAt, now)) continue;

    await db.insert(userNotifications).values({
      userId: t.userId,
      trackId: t.trackId,
      kind: "task_reminder",
      title: `Task Reminder: ${t.title}`,
      body: `Due soon (${new Date(t.dueAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}). Priority: ${t.priority}.`,
      linkUrl: "/tasks",
      dedupKey: `task-${t.id}`,
    });

    await db
      .update(studyTasks)
      .set({ reminderSentAt: now })
      .where(eq(studyTasks.id, t.id));

    taskRemindersSent += 1;

    if (row.emailOptIn && row.email) {
      await sendStudyNotificationEmail(
        row.email,
        `SkillPrep Reminder: ${t.title}`,
        `Your task "${t.title}" is scheduled soon. Open SkillPrep to stay on track and keep your streak!`,
        `${appUrl}/tasks`
      );
      emailsDispatched += 1;
    }
  }

  // 2. Smart Study Nudge ("Have not studied today" in user's Asia/Kolkata timezone)
  const targetUsers = await db
    .select({
      id: users.id,
      email: users.email,
      trackId: users.trackId,
      timezone: userSettings.timezone,
      emailOptIn: userSettings.emailRemindersOptIn,
      lastActiveDate: streaks.lastActiveDate,
    })
    .from(users)
    .leftJoin(userSettings, eq(users.id, userSettings.userId))
    .leftJoin(streaks, eq(users.id, streaks.userId))
    .where(
      and(
        isNull(users.deletedAt),
        ...(options.onlyUserId ? [eq(users.id, options.onlyUserId)] : [])
      )
    );

  for (const u of targetUsers) {
    const tz = u.timezone || "Asia/Kolkata";
    const todayStr = getDateStringInTimeZone(now, tz);
    if (u.lastActiveDate === todayStr) continue;

    const dedupKey = `daily-nudge-${u.id}-${todayStr}`;
    const [existing] = await db
      .select({ id: userNotifications.id })
      .from(userNotifications)
      .where(eq(userNotifications.dedupKey, dedupKey))
      .limit(1);

    if (existing) continue;

    await db.insert(userNotifications).values({
      userId: u.id,
      trackId: u.trackId,
      kind: "study_nudge",
      title: "Quick 5-Minute Study Nudge",
      body: "You haven't logged study activity today. Complete 1 task or 1 quick 5-question quiz to keep your streak!",
      linkUrl: "/games",
      dedupKey,
    });
    studyNudgesSent += 1;
  }

  // 3. 1-, 3-, and 7-Day Wrong-Answer Revision Reminders
  const revisionCandidates = await db
    .select({
      retryId: retryQueue.id,
      userId: retryQueue.userId,
      intervalLevel: retryQueue.intervalLevel,
      nextReviewDate: retryQueue.nextReviewDate,
      trackId: questions.trackId,
      questionText: questions.text,
    })
    .from(retryQueue)
    .innerJoin(questions, eq(retryQueue.questionId, questions.id))
    .where(
      and(
        lte(retryQueue.nextReviewDate, now),
        gte(retryQueue.nextReviewDate, new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000)),
        ...(options.onlyUserId ? [eq(retryQueue.userId, options.onlyUserId)] : [])
      )
    )
    .limit(50);

  const groupedByUser = new Map<number, { count: number; trackId: number; sample: string }>();
  for (const r of revisionCandidates) {
    const existing = groupedByUser.get(r.userId);
    if (!existing) {
      groupedByUser.set(r.userId, { count: 1, trackId: r.trackId, sample: r.questionText });
    } else {
      existing.count += 1;
    }
  }

  for (const [uid, info] of groupedByUser.entries()) {
    const todayStr = getDateStringInTimeZone(now, "Asia/Kolkata");
    const dedupKey = `rev-${uid}-${todayStr}`;
    const [already] = await db
      .select({ id: userNotifications.id })
      .from(userNotifications)
      .where(eq(userNotifications.dedupKey, dedupKey))
      .limit(1);

    if (already) continue;

    await db.insert(userNotifications).values({
      userId: uid,
      trackId: info.trackId,
      kind: "revision_due",
      title: `Revise ${info.count} Missed Question${info.count > 1 ? "s" : ""} (1/3/7-Day Loop)`,
      body: `Scheduled mistake revision due today: "${info.sample.slice(0, 75)}..."`,
      linkUrl: "/retry",
      dedupKey,
    });
    revisionRemindersSent += 1;
  }

  return {
    checkedAt: now.toISOString(),
    taskRemindersSent,
    studyNudgesSent,
    revisionRemindersSent,
    emailsDispatched,
  };
}
