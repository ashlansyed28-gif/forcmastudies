import { NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { db, studyPlans, subjectExamDates, subjects, userSettings } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { generateAndSaveStudyPlan } from "@/lib/study-plan-engine";

export async function GET() {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;

    const [existing] = await db
      .select()
      .from(studyPlans)
      .where(and(eq(studyPlans.userId, user.id), eq(studyPlans.trackId, activeTrackId)))
      .orderBy(desc(studyPlans.updatedAt))
      .limit(1);

    const courseSubjects = await db
      .select({ id: subjects.id, name: subjects.name, semester: subjects.semester })
      .from(subjects)
      .where(eq(subjects.trackId, activeTrackId))
      .orderBy(asc(subjects.semester), asc(subjects.orderIndex));

    const examDates = await db
      .select()
      .from(subjectExamDates)
      .where(
        and(eq(subjectExamDates.userId, user.id), eq(subjectExamDates.trackId, activeTrackId))
      );

    const plan =
      existing?.planJson ??
      (await generateAndSaveStudyPlan(user.id, {
        timeZone: user.timezone,
        syncTasks: false,
      }));

    return NextResponse.json({
      trackSlug: user.trackSlug || "bcom",
      plan,
      subjects: courseSubjects,
      examDates,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load study plan" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const body = await req.json().catch(() => ({}));

    // Optional: save per-subject exam date
    if (body.action === "set_exam_date" && body.subjectId && body.examDate) {
      const subjectId = Number(body.subjectId);
      const examDate = String(body.examDate);

      const [existingDate] = await db
        .select()
        .from(subjectExamDates)
        .where(
          and(
            eq(subjectExamDates.userId, user.id),
            eq(subjectExamDates.subjectId, subjectId)
          )
        )
        .limit(1);

      if (existingDate) {
        await db
          .update(subjectExamDates)
          .set({ examDate, updatedAt: new Date() })
          .where(eq(subjectExamDates.id, existingDate.id));
      } else {
        await db.insert(subjectExamDates).values({
          userId: user.id,
          trackId: activeTrackId,
          subjectId,
          examDate,
        });
      }
    }

    if (typeof body.hoursPerDay === "number") {
      await db
        .update(userSettings)
        .set({
          dailyStudyHours: Math.max(1, Math.min(16, Math.round(body.hoursPerDay))),
          updatedAt: new Date(),
        })
        .where(eq(userSettings.userId, user.id));
    }

    const generated = await generateAndSaveStudyPlan(user.id, {
      lighterMode: Boolean(body.lighterMode),
      hoursPerDay: typeof body.hoursPerDay === "number" ? body.hoursPerDay : undefined,
      syncTasks: body.syncTasks !== false,
      timeZone: user.timezone,
    });

    const examDates = await db
      .select()
      .from(subjectExamDates)
      .where(
        and(eq(subjectExamDates.userId, user.id), eq(subjectExamDates.trackId, activeTrackId))
      );

    return NextResponse.json({ plan: generated, examDates });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to regenerate study plan" }, { status: 500 });
  }
}
