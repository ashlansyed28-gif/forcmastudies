import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import {
  db,
  testAttempts,
  attemptAnswers,
  questions,
  subjects,
  topics,
  bookmarks,
} from "@/db";
import { getCurrentUser, readGuestToken } from "@/lib/auth/session";
import { saveAnswerSchema } from "@/lib/validators";
import { finalizeTestAttempt } from "@/lib/test-engine";
import { logStudentActivity } from "@/lib/activity-logger";
import { applyOptionOrder, validateSessionQuestion } from "@/lib/no-repeat-engine";

async function authorizeAttempt(attemptId: number) {
  const user = await getCurrentUser();
  const guestToken = user ? null : await readGuestToken();

  const [attempt] = await db
    .select()
    .from(testAttempts)
    .where(eq(testAttempts.id, attemptId))
    .limit(1);

  if (!attempt) return { attempt: null, user, authorized: false };

  const authorized =
    (user && attempt.userId === user.id) ||
    (!user && guestToken && attempt.guestToken === guestToken);

  return { attempt, user, authorized: Boolean(authorized) };
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
  try {
    const { attemptId: rawId } = await context.params;
    const attemptId = Number(rawId);
    if (!Number.isFinite(attemptId)) {
      return NextResponse.json({ error: "Invalid attempt ID" }, { status: 400 });
    }

    const { attempt, user, authorized } = await authorizeAttempt(attemptId);
    if (!attempt || !authorized) {
      return NextResponse.json({ error: "Test attempt not found" }, { status: 404 });
    }

    // Enforce server-side timer expiration even if client closed tab or disconnected
    if (attempt.status === "in_progress" && Date.now() >= attempt.endsAt.getTime()) {
      const finalized = await finalizeTestAttempt(
        attempt.id,
        "auto_submitted",
        user?.timezone || "Asia/Kolkata"
      );
      return NextResponse.json({
        attempt: finalized,
        expired: true,
        remainingSeconds: 0,
        questions: [],
      });
    }

    if (attempt.status !== "in_progress") {
      return NextResponse.json({
        attempt,
        expired: false,
        remainingSeconds: 0,
        questions: [],
      });
    }

    const rows = await db
      .select({
        answer: attemptAnswers,
        question: questions,
        subjectName: subjects.name,
        topicName: topics.name,
      })
      .from(attemptAnswers)
      .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .innerJoin(topics, eq(questions.topicId, topics.id))
      .where(eq(attemptAnswers.attemptId, attempt.id));

    rows.sort((a, b) => a.answer.orderIndex - b.answer.orderIndex);

    const validRows = rows.filter((r) => {
      const check = validateSessionQuestion({
        id: r.question.id,
        text: r.question.text,
        optionsJson: r.question.optionsJson,
        correctIndex: r.question.correctIndex,
      });
      if (!check.valid) {
        console.warn("[tests/attempt GET] Skipping malformed question", {
          attemptId: attempt.id,
          questionId: r.question.id,
          reason: check.reason,
        });
        return false;
      }
      return true;
    });

    const bookmarkedIds = new Set<number>();
    if (user && validRows.length > 0) {
      const bms = await db
        .select({ questionId: bookmarks.questionId })
        .from(bookmarks)
        .where(
          and(
            eq(bookmarks.userId, user.id),
            inArray(
              bookmarks.questionId,
              validRows.map((r) => r.question.id)
            )
          )
        );
      for (const b of bms) bookmarkedIds.add(b.questionId);
    }

    const remainingSeconds = Math.max(
      0,
      Math.floor((attempt.endsAt.getTime() - Date.now()) / 1000)
    );

    const formattedQuestions = validRows.map((r) => {
      const displayOpts = applyOptionOrder(
        r.question.optionsJson,
        r.question.correctIndex,
        r.answer.optionOrderJson
      );
      return {
        questionId: r.question.id,
        orderIndex: r.answer.orderIndex,
        text: r.question.text,
        options: displayOpts.options,
        difficulty: r.question.difficulty,
        subjectName: r.subjectName,
        topicName: r.topicName,
        chosenIndex: r.answer.chosenIndex,
        isMarkedReview: r.answer.isMarkedReview,
        timeTakenSec: r.answer.timeTakenSec,
        isBookmarked: bookmarkedIds.has(r.question.id),
      };
    });

    return NextResponse.json({
      attempt: {
        id: attempt.id,
        title: attempt.title,
        status: attempt.status,
        startedAt: attempt.startedAt,
        endsAt: attempt.endsAt,
        totalQuestions: formattedQuestions.length,
        config: attempt.configSnapshotJson,
        isGuest: !attempt.userId,
      },
      remainingSeconds,
      questions: formattedQuestions,
    });
  } catch (err) {
    console.error("Attempt GET error:", err);
    return NextResponse.json({ error: "Failed to load test" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
  try {
    const { attemptId: rawId } = await context.params;
    const attemptId = Number(rawId);
    if (!Number.isFinite(attemptId)) {
      return NextResponse.json({ error: "Invalid attempt ID" }, { status: 400 });
    }

    const { attempt, user, authorized } = await authorizeAttempt(attemptId);
    if (!attempt || !authorized) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    if (attempt.status !== "in_progress") {
      return NextResponse.json({ error: "Test is already submitted", alreadySubmitted: true }, { status: 409 });
    }

    // Reject late writes and auto-submit on server if clock expired
    if (Date.now() > attempt.endsAt.getTime() + 2000) {
      await finalizeTestAttempt(
        attempt.id,
        "auto_submitted",
        user?.timezone || "Asia/Kolkata"
      );
      return NextResponse.json({ error: "Time expired", expired: true }, { status: 409 });
    }

    const body = await req.json();
    const parsed = saveAnswerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid answer payload" }, { status: 400 });
    }

    const d = parsed.data;
    const [existing] = await db
      .select()
      .from(attemptAnswers)
      .where(
        and(
          eq(attemptAnswers.attemptId, attempt.id),
          eq(attemptAnswers.questionId, d.questionId)
        )
      )
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Question not in this test" }, { status: 404 });
    }

    const updateSet: Record<string, unknown> = {
      timeTakenSec: existing.timeTakenSec + d.timeTakenSec,
      answeredAt: new Date(),
    };
    if (d.chosenIndex !== undefined) updateSet.chosenIndex = d.chosenIndex;
    if (d.isMarkedReview !== undefined) updateSet.isMarkedReview = d.isMarkedReview;

    await db
      .update(attemptAnswers)
      .set(updateSet)
      .where(eq(attemptAnswers.id, existing.id));

    if (user && d.chosenIndex !== undefined && d.chosenIndex !== null) {
      await logStudentActivity(user.id, "question_answered", String(d.questionId), {
        attemptId: attempt.id,
        timeTakenSec: d.timeTakenSec,
      });
    }

    return NextResponse.json({
      ok: true,
      remainingSeconds: Math.max(
        0,
        Math.floor((attempt.endsAt.getTime() - Date.now()) / 1000)
      ),
    });
  } catch (err) {
    console.error("Save answer error:", err);
    return NextResponse.json({ error: "Could not save answer" }, { status: 500 });
  }
}
