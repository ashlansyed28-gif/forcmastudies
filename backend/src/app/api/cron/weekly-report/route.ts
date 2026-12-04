import { NextResponse } from "next/server";
import { and, eq, gte, sql } from "drizzle-orm";
import {
  db,
  users,
  userSettings,
  xpEvents,
  testAttempts,
  studyTasks,
  pomodoroSessions,
  userNotifications,
} from "@/db";
import { getCurrentUser } from "@/lib/auth/session";
import { sendStudyNotificationEmail } from "@/lib/mail";

async function buildWeeklyDigestForUser(userId: number, trackId: number) {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [xpRow] = await db
    .select({ pts: sql<number>`coalesce(sum(${xpEvents.points}), 0)::int` })
    .from(xpEvents)
    .where(and(eq(xpEvents.userId, userId), gte(xpEvents.createdAt, sevenDaysAgo)));

  const [testsRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(testAttempts)
    .where(
      and(
        eq(testAttempts.userId, userId),
        eq(testAttempts.trackId, trackId),
        gte(testAttempts.startedAt, sevenDaysAgo)
      )
    );

  const [tasksRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(studyTasks)
    .where(
      and(
        eq(studyTasks.userId, userId),
        eq(studyTasks.trackId, trackId),
        eq(studyTasks.status, "done"),
        gte(studyTasks.completedAt, sevenDaysAgo)
      )
    );

  const [focusRow] = await db
    .select({ mins: sql<number>`coalesce(sum(${pomodoroSessions.durationMins}), 0)::int` })
    .from(pomodoroSessions)
    .where(
      and(
        eq(pomodoroSessions.userId, userId),
        eq(pomodoroSessions.trackId, trackId),
        gte(pomodoroSessions.completedAt, sevenDaysAgo)
      )
    );

  return {
    weeklyXp: xpRow?.pts ?? 0,
    testsCompleted: testsRow?.count ?? 0,
    tasksCompleted: tasksRow?.count ?? 0,
    focusMinutes: focusRow?.mins ?? 0,
  };
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const user = await getCurrentUser();

  // Mode 1: Logged-in user requests immediate Weekly Progress Report digest
  if (body.selfDigest && user) {
    const summary = await buildWeeklyDigestForUser(user.id, user.trackId || 1);
    const msg = `Weekly Progress (${(user.trackSlug || "bcom").toUpperCase()}): ${summary.weeklyXp} XP earned, ${summary.testsCompleted} mock tests, ${summary.tasksCompleted} tasks completed, ${summary.focusMinutes} focus mins.`;

    await db.insert(userNotifications).values({
      userId: user.id,
      trackId: user.trackId,
      kind: "weekly_report",
      title: "Your Weekly Study Report",
      body: msg,
      linkUrl: "/analytics",
    });

    await sendStudyNotificationEmail(
      user.email,
      "Your SkillPrep Weekly Progress Report",
      msg,
      `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/analytics`
    );

    return NextResponse.json({
      ok: true,
      summary,
      message: "Weekly Progress Report added to Notifications & emailed!",
    });
  }

  // Mode 2: Scheduled Cron batch for all opted-in users
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  const isCronAuthorized = Boolean(cronSecret && bearerToken && bearerToken === cronSecret);

  if (!isCronAuthorized && user?.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const optedInUsers = await db
    .select({
      id: users.id,
      email: users.email,
      trackId: users.trackId,
    })
    .from(users)
    .innerJoin(userSettings, eq(users.id, userSettings.userId))
    .where(eq(userSettings.weeklyReportOptIn, true));

  let sent = 0;
  for (const u of optedInUsers) {
    const s = await buildWeeklyDigestForUser(u.id, u.trackId || 1);
    await sendStudyNotificationEmail(
      u.email,
      "Your SkillPrep Weekly Progress Report",
      `Weekly summary: ${s.weeklyXp} XP, ${s.testsCompleted} mock tests, ${s.tasksCompleted} tasks done, ${s.focusMinutes} focus mins.`
    );
    sent += 1;
  }

  return NextResponse.json({ ok: true, reportsSent: sent });
}
