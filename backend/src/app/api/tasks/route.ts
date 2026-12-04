import { NextResponse } from "next/server";
import { and, asc, eq, gte, lt, ne } from "drizzle-orm";
import { z } from "zod";
import { db, studyTasks, subjects, topics } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import {
  applyQualifyingActionForStreak,
  awardXp,
  logStudentActivity,
} from "@/lib/activity-logger";
import { getDateStringInTimeZone } from "@/lib/streak";
import {
  computeNextRecurringDueDate,
  runReminderSchedulerCycle,
} from "@/lib/tasks/scheduler";

const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(180),
  notes: z.string().max(1500).optional(),
  dueAt: z.string().datetime().optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  repeatRule: z.enum(["none", "daily", "weekly"]).default("none"),
  remindBeforeMins: z.coerce.number().int().min(0).max(1440).default(10),
  subjectId: z.coerce.number().int().positive().optional(),
  topicId: z.coerce.number().int().positive().optional(),
  sourceType: z.string().max(40).default("manual"),
  subtasks: z
    .array(z.object({ id: z.string(), title: z.string(), done: z.boolean() }))
    .default([]),
});

const patchTaskSchema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(["todo", "doing", "done"]).optional(),
  title: z.string().trim().min(2).max(180).optional(),
  notes: z.string().max(1500).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  dueAt: z.string().datetime().optional(),
  subtasks: z
    .array(z.object({ id: z.string(), title: z.string(), done: z.boolean() }))
    .optional(),
});

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const url = new URL(req.url);
    const view = url.searchParams.get("view") || "all";

    // Run lightweight due reminder check for this user lazily so in-app alerts stay fresh
    await runReminderSchedulerCycle({ onlyUserId: user.id }).catch(() => {});

    const allTasks = await db
      .select({
        task: studyTasks,
        subjectName: subjects.name,
        topicName: topics.name,
      })
      .from(studyTasks)
      .leftJoin(subjects, eq(studyTasks.subjectId, subjects.id))
      .leftJoin(topics, eq(studyTasks.topicId, topics.id))
      .where(and(eq(studyTasks.userId, user.id), eq(studyTasks.trackId, activeTrackId)))
      .orderBy(asc(studyTasks.dueAt));

    const now = new Date();
    const tz = user.timezone || "Asia/Kolkata";
    const todayStr = getDateStringInTimeZone(now, tz);

    const mapped = allTasks.map((r) => ({
      ...r.task,
      subjectName: r.subjectName,
      topicName: r.topicName,
      dueDayStr: getDateStringInTimeZone(r.task.dueAt, tz),
    }));

    const filtered = mapped.filter((t) => {
      if (view === "completed") return t.status === "done";
      if (view === "overdue") return t.status !== "done" && t.dueAt < now && t.dueDayStr < todayStr;
      if (view === "today") return t.status !== "done" && t.dueDayStr === todayStr;
      if (view === "upcoming") return t.status !== "done" && t.dueDayStr > todayStr;
      return true;
    });

    const courseSubjects = await db
      .select({ id: subjects.id, name: subjects.name })
      .from(subjects)
      .where(eq(subjects.trackId, activeTrackId))
      .orderBy(asc(subjects.name));

    return NextResponse.json({
      trackSlug: user.trackSlug || "bcom",
      timezone: tz,
      tasks: filtered,
      counts: {
        today: mapped.filter((t) => t.status !== "done" && t.dueDayStr === todayStr).length,
        upcoming: mapped.filter((t) => t.status !== "done" && t.dueDayStr > todayStr).length,
        overdue: mapped.filter(
          (t) => t.status !== "done" && t.dueAt < now && t.dueDayStr < todayStr
        ).length,
        completed: mapped.filter((t) => t.status === "done").length,
      },
      subjects: courseSubjects,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Tasks GET error:", err);
    return NextResponse.json({ error: "Failed to load tasks" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const body = await req.json();

    if (body.action === "reschedule_missed") {
      const now = new Date();
      const overdue = await db
        .select()
        .from(studyTasks)
        .where(
          and(
            eq(studyTasks.userId, user.id),
            eq(studyTasks.trackId, activeTrackId),
            ne(studyTasks.status, "done"),
            lt(studyTasks.dueAt, now)
          )
        );

      let rescheduledCount = 0;
      for (let i = 0; i < overdue.length; i++) {
        const nextDue = new Date(now.getTime() + (i % 3) * 24 * 60 * 60 * 1000 + 3 * 3600 * 1000);
        await db
          .update(studyTasks)
          .set({ dueAt: nextDue, reminderSentAt: null, updatedAt: new Date() })
          .where(eq(studyTasks.id, overdue[i].id));
        rescheduledCount += 1;
      }
      return NextResponse.json({ ok: true, rescheduledCount });
    }

    const parsed = createTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid task details" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const dueDate = d.dueAt ? new Date(d.dueAt) : new Date(Date.now() + 2 * 60 * 60 * 1000);

    const [created] = await db
      .insert(studyTasks)
      .values({
        userId: user.id,
        trackId: activeTrackId,
        subjectId: d.subjectId ?? null,
        topicId: d.topicId ?? null,
        title: d.title,
        notes: d.notes ?? null,
        dueAt: dueDate,
        priority: d.priority,
        status: "todo",
        repeatRule: d.repeatRule,
        subtasksJson: d.subtasks,
        remindBeforeMins: d.remindBeforeMins,
        sourceType: d.sourceType,
      })
      .returning();

    return NextResponse.json({ ok: true, task: created });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create task" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const body = await req.json();
    const parsed = patchTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid task update" }, { status: 400 });
    }

    const d = parsed.data;
    const [existing] = await db
      .select()
      .from(studyTasks)
      .where(
        and(
          eq(studyTasks.id, d.id),
          eq(studyTasks.userId, user.id),
          eq(studyTasks.trackId, activeTrackId)
        )
      )
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Task not found in your active course" }, { status: 404 });
    }

    const now = new Date();
    const becomingDone = d.status === "done" && existing.status !== "done";

    const updateSet: Record<string, unknown> = { updatedAt: now };
    if (d.status) updateSet.status = d.status;
    if (d.title) updateSet.title = d.title;
    if (d.notes !== undefined) updateSet.notes = d.notes;
    if (d.priority) updateSet.priority = d.priority;
    if (d.dueAt) {
      updateSet.dueAt = new Date(d.dueAt);
      updateSet.reminderSentAt = null;
    }
    if (d.subtasks) updateSet.subtasksJson = d.subtasks;
    if (becomingDone) {
      updateSet.completedAt = now;
      if (!existing.xpAwarded) updateSet.xpAwarded = true;
    }

    const [updated] = await db
      .update(studyTasks)
      .set(updateSet)
      .where(eq(studyTasks.id, existing.id))
      .returning();

    let xpEarned = 0;
    let streakResult: unknown = null;

    if (becomingDone && !existing.xpAwarded) {
      xpEarned = existing.priority === "high" ? 25 : 15;
      await awardXp(user.id, "task_completed", xpEarned, String(existing.id));
      await logStudentActivity(user.id, "task_completed", String(existing.id), {
        title: existing.title,
        xpEarned,
      });
      streakResult = await applyQualifyingActionForStreak(
        user.id,
        "task_completed",
        user.timezone
      );
    }

    // Spawn next recurring instance automatically if repeating
    if (becomingDone && existing.repeatRule !== "none") {
      const nextDue = computeNextRecurringDueDate(existing.dueAt, existing.repeatRule);
      if (nextDue) {
        await db.insert(studyTasks).values({
          userId: user.id,
          trackId: existing.trackId,
          subjectId: existing.subjectId,
          topicId: existing.topicId,
          title: existing.title,
          notes: existing.notes,
          dueAt: nextDue,
          priority: existing.priority,
          status: "todo",
          repeatRule: existing.repeatRule,
          subtasksJson: existing.subtasksJson.map((s) => ({ ...s, done: false })),
          remindBeforeMins: existing.remindBeforeMins,
          sourceType: existing.sourceType,
        });
      }
    }

    return NextResponse.json({ ok: true, task: updated, xpEarned, streakResult });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update task" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const id = Number(url.searchParams.get("id") || 0);
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    await db
      .delete(studyTasks)
      .where(and(eq(studyTasks.id, id), eq(studyTasks.userId, user.id), gte(studyTasks.id, 1)));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete task" }, { status: 500 });
  }
}
