import { NextResponse } from "next/server";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, pomodoroSessions, subjects } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import {
  applyQualifyingActionForStreak,
  awardXp,
  logStudentActivity,
} from "@/lib/activity-logger";

const createSessionSchema = z.object({
  subjectId: z.coerce.number().int().positive().optional(),
  durationMins: z.coerce.number().int().min(5).max(120).default(25),
  label: z.string().max(120).optional(),
});

export async function GET() {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;

    const recent = await db
      .select({
        id: pomodoroSessions.id,
        durationMins: pomodoroSessions.durationMins,
        label: pomodoroSessions.label,
        completedAt: pomodoroSessions.completedAt,
        subjectName: subjects.name,
      })
      .from(pomodoroSessions)
      .leftJoin(subjects, eq(pomodoroSessions.subjectId, subjects.id))
      .where(
        and(
          eq(pomodoroSessions.userId, user.id),
          eq(pomodoroSessions.trackId, activeTrackId)
        )
      )
      .orderBy(desc(pomodoroSessions.completedAt))
      .limit(15);

    const [totRow] = await db
      .select({
        totalMins: sql<number>`coalesce(sum(${pomodoroSessions.durationMins}), 0)::int`,
        count: sql<number>`count(*)::int`,
      })
      .from(pomodoroSessions)
      .where(
        and(
          eq(pomodoroSessions.userId, user.id),
          eq(pomodoroSessions.trackId, activeTrackId)
        )
      );

    const courseSubjects = await db
      .select({ id: subjects.id, name: subjects.name })
      .from(subjects)
      .where(eq(subjects.trackId, activeTrackId))
      .orderBy(asc(subjects.name));

    return NextResponse.json({
      trackSlug: user.trackSlug || "bcom",
      totalFocusMins: totRow?.totalMins ?? 0,
      totalSessions: totRow?.count ?? 0,
      sessions: recent,
      subjects: courseSubjects,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load focus sessions" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const body = await req.json();
    const parsed = createSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid focus session" }, { status: 400 });
    }

    const [created] = await db
      .insert(pomodoroSessions)
      .values({
        userId: user.id,
        trackId: activeTrackId,
        subjectId: parsed.data.subjectId ?? null,
        durationMins: parsed.data.durationMins,
        label: parsed.data.label || "Deep Study Sprint",
      })
      .returning();

    const xpEarned = Math.min(40, Math.max(10, Math.round(parsed.data.durationMins * 0.8)));
    await awardXp(user.id, "pomodoro_focus", xpEarned, String(created.id));
    await logStudentActivity(user.id, "pomodoro_completed", String(created.id), {
      durationMins: parsed.data.durationMins,
      xpEarned,
    });
    const streakResult = await applyQualifyingActionForStreak(
      user.id,
      "pomodoro_completed",
      user.timezone
    );

    return NextResponse.json({ ok: true, session: created, xpEarned, streakResult });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save focus session" }, { status: 500 });
  }
}
