import { and, asc, desc, eq, lt, ne } from "drizzle-orm";
import {
  db,
  studyPlans,
  studyTasks,
  subjectExamDates,
  subjects,
  topics,
  tracks,
  users,
  userSettings,
} from "@/db";
import { getStudentStudyContext } from "./ai/context";
import { getDateStringInTimeZone } from "./streak";

export interface DailyStudyItem {
  day: string;
  dateStr: string;
  subjectId?: number;
  subjectName?: string;
  focus: string;
  tasks: string[];
  minutes: number;
}

export interface StudyPlanPayload {
  generatedAt: string;
  trackSlug: "bcom" | "bsc" | "cma";
  lighterMode: boolean;
  hoursPerDay: number;
  examDate: string | null;
  headline: string;
  days: DailyStudyItem[];
}

export async function generateAndSaveStudyPlan(
  userId: number,
  options: {
    lighterMode?: boolean;
    timeZone?: string;
    hoursPerDay?: number;
    syncTasks?: boolean;
  } = {}
): Promise<StudyPlanPayload> {
  const [user] = await db
    .select({
      examDate: users.examDate,
      trackId: users.trackId,
      trackSlug: tracks.slug,
    })
    .from(users)
    .leftJoin(tracks, eq(users.trackId, tracks.id))
    .where(eq(users.id, userId))
    .limit(1);

  const [settingsRow] = await db
    .select({ dailyStudyHours: userSettings.dailyStudyHours })
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);

  const activeTrackId = user?.trackId || 1;
  const trackSlug: "bcom" | "bsc" | "cma" =
    user?.trackSlug === "cma" ? "cma" : user?.trackSlug === "bsc" ? "bsc" : "bcom";

  const hoursPerDay = Math.max(
    1,
    Math.min(14, options.hoursPerDay ?? settingsRow?.dailyStudyHours ?? 3)
  );
  const lighterMode = Boolean(options.lighterMode);
  const tz = options.timeZone || "Asia/Kolkata";
  const now = new Date();
  const weekStart = getDateStringInTimeZone(now, tz);

  // Reschedule missed planner tasks forward automatically
  const overduePlannerTasks = await db
    .select()
    .from(studyTasks)
    .where(
      and(
        eq(studyTasks.userId, userId),
        eq(studyTasks.trackId, activeTrackId),
        ne(studyTasks.status, "done"),
        lt(studyTasks.dueAt, now)
      )
    );
  for (let i = 0; i < overduePlannerTasks.length; i++) {
    const shiftedDue = new Date(now.getTime() + (i % 2) * 24 * 60 * 60 * 1000 + 2 * 3600 * 1000);
    await db
      .update(studyTasks)
      .set({ dueAt: shiftedDue, reminderSentAt: null, updatedAt: now })
      .where(eq(studyTasks.id, overduePlannerTasks[i].id));
  }

  const ctx = await getStudentStudyContext(userId);

  // Load course subjects ordered by nearest exam date first
  const courseSubjects = await db
    .select({ id: subjects.id, name: subjects.name })
    .from(subjects)
    .where(eq(subjects.trackId, activeTrackId))
    .orderBy(asc(subjects.semester), asc(subjects.orderIndex));

  const savedExamDates = await db
    .select({
      subjectId: subjectExamDates.subjectId,
      examDate: subjectExamDates.examDate,
    })
    .from(subjectExamDates)
    .where(
      and(eq(subjectExamDates.userId, userId), eq(subjectExamDates.trackId, activeTrackId))
    );

  const examDateMap = new Map(savedExamDates.map((e) => [e.subjectId, e.examDate]));
  const topicCounts = await db
    .select({
      subjectId: topics.subjectId,
      name: topics.name,
      importanceScore: topics.importanceScore,
    })
    .from(topics)
    .innerJoin(subjects, eq(topics.subjectId, subjects.id))
    .where(eq(subjects.trackId, activeTrackId))
    .orderBy(desc(topics.importanceScore));

  const topicsBySubject = new Map<number, string[]>();
  for (const t of topicCounts) {
    const arr = topicsBySubject.get(t.subjectId) || [];
    arr.push(t.name);
    topicsBySubject.set(t.subjectId, arr);
  }

  // Sort subjects by closest exam date + weak accuracy
  const weakSubjSet = new Set(
    ctx.subjectPerformance.filter((s) => s.accuracy < 70).map((s) => s.subjectName)
  );
  const prioritizedSubjects = [...courseSubjects].sort((a, b) => {
    const da = examDateMap.get(a.id) || "9999-12-31";
    const dbDate = examDateMap.get(b.id) || "9999-12-31";
    if (da !== dbDate) return da.localeCompare(dbDate);
    const wa = weakSubjSet.has(a.name) ? 0 : 1;
    const wb = weakSubjSet.has(b.name) ? 0 : 1;
    return wa - wb;
  });

  const dailyMins = lighterMode ? 20 : hoursPerDay * 45;
  const days: DailyStudyItem[] = [];

  for (let idx = 0; idx < 7; idx++) {
    const dayDate = new Date(now.getTime() + idx * 24 * 60 * 60 * 1000);
    const dateStr = getDateStringInTimeZone(dayDate, tz);
    const subj =
      prioritizedSubjects.length > 0
        ? prioritizedSubjects[idx % Math.min(prioritizedSubjects.length, 6)]
        : null;
    const subjTopics = subj ? topicsBySubject.get(subj.id) || [] : [];
    const primaryTopic =
      subjTopics[0] || ctx.weakTopics[0]?.topicName || subj?.name || "Core Concepts";
    const subExam = subj ? examDateMap.get(subj.id) : null;

    if (lighterMode && idx === 0) {
      days.push({
        day: "Day 1 (Light Recovery)",
        dateStr,
        subjectId: subj?.id,
        subjectName: subj?.name,
        focus: "Gentle Reset & Revision",
        tasks: [
          "Review 5 SM-2 flashcards",
          "Read 1 high-importance topic summary",
          "Play 1 calm 5-question quiz sprint",
        ],
        minutes: 20,
      });
      continue;
    }

    const tasks = [
      `Study high-priority topic: ${primaryTopic}`,
      `Review formula sheet & attempt 5-question blitz on ${subj?.name || "core subject"}`,
      idx % 2 === 1
        ? "Clear SM-2 due flashcards & yesterday's wrong answers"
        : `Take a 15-min timed mock on ${subj?.name || trackSlug.toUpperCase()}`,
    ];

    days.push({
      day: `Day ${idx + 1}`,
      dateStr,
      subjectId: subj?.id,
      subjectName: subj?.name,
      focus: subExam
        ? `${subj?.name} (Exam: ${subExam})`
        : `${subj?.name || trackSlug.toUpperCase()} • ${primaryTopic}`,
      tasks,
      minutes: dailyMins,
    });
  }

  // Optionally sync first 3 days into studyTasks cleanly without duplicates
  if (options.syncTasks) {
    for (let i = 0; i < Math.min(3, days.length); i++) {
      const d = days[i];
      const title = `Planner (${d.dateStr}): ${d.tasks[0]}`.slice(0, 175);
      const [already] = await db
        .select({ id: studyTasks.id })
        .from(studyTasks)
        .where(
          and(
            eq(studyTasks.userId, userId),
            eq(studyTasks.trackId, activeTrackId),
            eq(studyTasks.title, title)
          )
        )
        .limit(1);

      if (!already) {
        const dueAt = new Date(now.getTime() + i * 24 * 60 * 60 * 1000 + 4 * 3600 * 1000);
        await db.insert(studyTasks).values({
          userId,
          trackId: activeTrackId,
          subjectId: d.subjectId ?? null,
          title,
          notes: d.tasks.join("\n• "),
          dueAt,
          priority: i === 0 ? "high" : "medium",
          status: "todo",
          repeatRule: "none",
          remindBeforeMins: 60,
          sourceType: "planner",
        });
      }
    }
  }

  const nearestExam = savedExamDates.sort((a, b) => a.examDate.localeCompare(b.examDate))[0]
    ?.examDate;

  const headline = lighterMode
    ? "Lighter Stress-Friendly Plan: short wins with automatic overdue rescheduling."
    : nearestExam
      ? `${trackSlug.toUpperCase()} Exam-Countdown Plan (${hoursPerDay}h/day) — next exam on ${nearestExam}.`
      : `Personalized ${trackSlug.toUpperCase()} Syllabus Plan (${hoursPerDay}h/day) synced with your weak topics.`;

  const payload: StudyPlanPayload = {
    generatedAt: now.toISOString(),
    trackSlug,
    lighterMode,
    hoursPerDay,
    examDate: nearestExam ?? user?.examDate ?? null,
    headline,
    days,
  };

  const existing = await db
    .select({ id: studyPlans.id })
    .from(studyPlans)
    .where(and(eq(studyPlans.userId, userId), eq(studyPlans.trackId, activeTrackId)))
    .orderBy(desc(studyPlans.updatedAt))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(studyPlans)
      .set({
        weekStart,
        planJson: payload as unknown as Record<string, unknown>,
        updatedAt: now,
      })
      .where(eq(studyPlans.id, existing[0].id));
  } else {
    await db.insert(studyPlans).values({
      userId,
      trackId: activeTrackId,
      weekStart,
      planJson: payload as unknown as Record<string, unknown>,
    });
  }

  return payload;
}
