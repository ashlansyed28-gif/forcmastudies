import { NextResponse } from "next/server";
import { and, asc, eq, lte } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  flashcards,
  bookmarks,
  questions,
  subjects,
  topics,
  attemptAnswers,
  testAttempts,
} from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import {
  computeSm2Schedule,
  createFlashcardIfMissing,
} from "@/lib/flashcards-sm2";
import { STARTER_FLASHCARDS_BY_TRACK } from "@/lib/flashcards-starter";
import { applyQualifyingActionForStreak, awardXp } from "@/lib/activity-logger";

const createCardSchema = z.object({
  front: z.string().trim().min(3).max(800),
  back: z.string().trim().min(2).max(1500),
  hint: z.string().max(400).optional(),
  subjectId: z.coerce.number().int().positive().optional(),
  topicId: z.coerce.number().int().positive().optional(),
  sourceKind: z.string().max(40).default("manual"),
});

const gradeCardSchema = z.object({
  id: z.coerce.number().int().positive(),
  quality: z.coerce.number().int().min(0).max(5), // 0 Again, 2 Hard, 4 Good, 5 Easy
});

async function syncMistakesAndBookmarksToFlashcards(
  userId: number,
  trackId: number,
  trackSlug: "bcom" | "bsc" | "cma"
) {
  // 0. Ensure course-scoped starter Tricks, Formulas & Law flashcards exist
  const starterCards = STARTER_FLASHCARDS_BY_TRACK[trackSlug] || STARTER_FLASHCARDS_BY_TRACK.bcom;
  for (const sc of starterCards) {
    await createFlashcardIfMissing({
      userId,
      trackId,
      front: sc.front,
      back: sc.back,
      hint: sc.hint,
      sourceKind: sc.sourceKind,
    });
  }

  // 1. Auto-import bookmarked questions for this course
  const bms = await db
    .select({
      questionId: questions.id,
      subjectId: questions.subjectId,
      topicId: questions.topicId,
      text: questions.text,
      options: questions.optionsJson,
      correctIndex: questions.correctIndex,
      explanation: questions.explanation,
      topperTip: questions.topperTip,
      sourceUrl: questions.sourceUrl,
    })
    .from(bookmarks)
    .innerJoin(questions, eq(bookmarks.questionId, questions.id))
    .where(and(eq(bookmarks.userId, userId), eq(questions.trackId, trackId)))
    .limit(20);

  for (const b of bms) {
    const answerText = b.options?.[b.correctIndex] || "";
    await createFlashcardIfMissing({
      userId,
      trackId,
      subjectId: b.subjectId,
      topicId: b.topicId,
      questionId: b.questionId,
      front: b.text,
      back: `${answerText}\n\n${b.explanation}`,
      hint: b.topperTip,
      sourceUrl: b.sourceUrl,
      sourceKind: "bookmark",
    });
  }

  // 2. Auto-import wrong answers from course mock tests
  const wrongs = await db
    .select({
      questionId: questions.id,
      subjectId: questions.subjectId,
      topicId: questions.topicId,
      text: questions.text,
      options: questions.optionsJson,
      correctIndex: questions.correctIndex,
      explanation: questions.explanation,
      topperTip: questions.topperTip,
      sourceUrl: questions.sourceUrl,
    })
    .from(attemptAnswers)
    .innerJoin(testAttempts, eq(attemptAnswers.attemptId, testAttempts.id))
    .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
    .where(
      and(
        eq(testAttempts.userId, userId),
        eq(questions.trackId, trackId),
        eq(attemptAnswers.isCorrect, false)
      )
    )
    .limit(25);

  for (const w of wrongs) {
    const answerText = w.options?.[w.correctIndex] || "";
    await createFlashcardIfMissing({
      userId,
      trackId,
      subjectId: w.subjectId,
      topicId: w.topicId,
      questionId: w.questionId,
      front: w.text,
      back: `${answerText}\n\n${w.explanation}`,
      hint: w.topperTip,
      sourceUrl: w.sourceUrl,
      sourceKind: "wrong_answer",
    });
  }
}

export async function GET() {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const trackSlug = user.trackSlug || "bcom";

    await syncMistakesAndBookmarksToFlashcards(user.id, activeTrackId, trackSlug);

    const now = new Date();
    const allCards = await db
      .select({
        card: flashcards,
        subjectName: subjects.name,
        topicName: topics.name,
      })
      .from(flashcards)
      .leftJoin(subjects, eq(flashcards.subjectId, subjects.id))
      .leftJoin(topics, eq(flashcards.topicId, topics.id))
      .where(and(eq(flashcards.userId, user.id), eq(flashcards.trackId, activeTrackId)))
      .orderBy(asc(flashcards.nextReviewAt));

    const dueCount = allCards.filter((c) => c.card.nextReviewAt <= now).length;
    const dueCards = allCards
      .filter((c) => c.card.nextReviewAt <= now)
      .map((c) => ({ ...c.card, subjectName: c.subjectName, topicName: c.topicName }));

    return NextResponse.json({
      trackSlug: user.trackSlug || "bcom",
      dueCount,
      totalCount: allCards.length,
      dueCards,
      allCards: allCards.map((c) => ({
        ...c.card,
        subjectName: c.subjectName,
        topicName: c.topicName,
      })),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load flashcards" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const body = await req.json();
    const parsed = createCardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid flashcard" },
        { status: 400 }
      );
    }

    const card = await createFlashcardIfMissing({
      userId: user.id,
      trackId: activeTrackId,
      subjectId: parsed.data.subjectId ?? null,
      topicId: parsed.data.topicId ?? null,
      front: parsed.data.front,
      back: parsed.data.back,
      hint: parsed.data.hint ?? null,
      sourceKind: parsed.data.sourceKind,
    });

    return NextResponse.json({ ok: true, card });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create flashcard" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const body = await req.json();
    const parsed = gradeCardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid review rating" }, { status: 400 });
    }

    const [card] = await db
      .select()
      .from(flashcards)
      .where(
        and(
          eq(flashcards.id, parsed.data.id),
          eq(flashcards.userId, user.id),
          eq(flashcards.trackId, activeTrackId)
        )
      )
      .limit(1);

    if (!card) {
      return NextResponse.json({ error: "Flashcard not found" }, { status: 404 });
    }

    const now = new Date();
    const next = computeSm2Schedule(
      card.easeFactor,
      card.intervalDays,
      card.repetitions,
      parsed.data.quality,
      now
    );

    const [updated] = await db
      .update(flashcards)
      .set({
        easeFactor: next.easeFactor,
        intervalDays: next.intervalDays,
        repetitions: next.repetitions,
        nextReviewAt: next.nextReviewAt,
        lastReviewedAt: now,
      })
      .where(eq(flashcards.id, card.id))
      .returning();

    await awardXp(user.id, "flashcard_review", 5, String(card.id));
    await applyQualifyingActionForStreak(user.id, "flashcard_review", user.timezone);

    const [dueRemainingRow] = await db
      .select({ id: flashcards.id })
      .from(flashcards)
      .where(
        and(
          eq(flashcards.userId, user.id),
          eq(flashcards.trackId, activeTrackId),
          lte(flashcards.nextReviewAt, now)
        )
      );

    return NextResponse.json({
      ok: true,
      card: updated,
      xpEarned: 5,
      hasMoreDue: Boolean(dueRemainingRow),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to review flashcard" }, { status: 500 });
  }
}
