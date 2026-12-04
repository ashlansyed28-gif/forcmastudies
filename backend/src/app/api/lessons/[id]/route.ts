import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, lessons, lessonProgress, subjects, topics, certificates } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import {
  applyQualifyingActionForStreak,
  awardXp,
  logStudentActivity,
} from "@/lib/activity-logger";
import { generateShortCode } from "@/lib/auth/crypto";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const lessonId = Number(id);
    if (!Number.isFinite(lessonId)) {
      return NextResponse.json({ error: "Invalid lesson ID" }, { status: 400 });
    }

    const [lesson] = await db
      .select({
        id: lessons.id,
        trackId: lessons.trackId,
        title: lessons.title,
        summary: lessons.summary,
        durationMins: lessons.durationMins,
        cards: lessons.cardsJson,
        subjectName: subjects.name,
        topicName: topics.name,
      })
      .from(lessons)
      .innerJoin(subjects, eq(lessons.subjectId, subjects.id))
      .innerJoin(topics, eq(lessons.topicId, topics.id))
      .where(eq(lessons.id, lessonId))
      .limit(1);

    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    const [prog] = await db
      .select()
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, user.id), eq(lessonProgress.lessonId, lessonId)))
      .limit(1);

    if (!prog) {
      await db.insert(lessonProgress).values({
        userId: user.id,
        lessonId,
        currentCard: 0,
      });
      await logStudentActivity(user.id, "lesson_started", String(lessonId), {
        title: lesson.title,
      });
    }

    return NextResponse.json({
      lesson,
      progress: prog ?? { currentCard: 0, completedAt: null },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load lesson" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const lessonId = Number(id);
    const { currentCard, completed } = (await req.json()) as {
      currentCard?: number;
      completed?: boolean;
    };

    const [lesson] = await db
      .select()
      .from(lessons)
      .where(eq(lessons.id, lessonId))
      .limit(1);

    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    const [existing] = await db
      .select()
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, user.id), eq(lessonProgress.lessonId, lessonId)))
      .limit(1);

    const now = new Date();
    const wasCompleted = Boolean(existing?.completedAt);
    const nextCompletedAt = completed ? existing?.completedAt ?? now : existing?.completedAt ?? null;

    if (existing) {
      await db
        .update(lessonProgress)
        .set({
          currentCard: typeof currentCard === "number" ? currentCard : existing.currentCard,
          completedAt: nextCompletedAt,
          updatedAt: now,
        })
        .where(eq(lessonProgress.id, existing.id));
    } else {
      await db.insert(lessonProgress).values({
        userId: user.id,
        lessonId,
        currentCard: currentCard ?? 0,
        completedAt: nextCompletedAt,
      });
    }

    let streakResult = null;
    let certificateIssued = null;

    if (completed && !wasCompleted) {
      await logStudentActivity(user.id, "lesson_completed", String(lessonId), {
        title: lesson.title,
      });
      await awardXp(user.id, "lesson_completed", 30, String(lessonId));
      streakResult = await applyQualifyingActionForStreak(
        user.id,
        "lesson_completed",
        user.timezone
      );

      // Issue free completion certificate for finished mini-course
      const existingCert = await db
        .select()
        .from(certificates)
        .where(and(eq(certificates.userId, user.id), eq(certificates.title, lesson.title)))
        .limit(1);

      if (existingCert.length === 0) {
        const [cert] = await db
          .insert(certificates)
          .values({
            userId: user.id,
            trackId: lesson.trackId,
            title: lesson.title,
            verifyCode: `SP-${generateShortCode(10)}`,
          })
          .returning();
        certificateIssued = cert;
        await logStudentActivity(user.id, "certificate_issued", String(cert.id), {
          title: cert.title,
        });
      }
    }

    return NextResponse.json({
      ok: true,
      completed: Boolean(nextCompletedAt),
      streakResult,
      certificateIssued,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save progress" }, { status: 500 });
  }
}
