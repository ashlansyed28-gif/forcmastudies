import { and, eq } from "drizzle-orm";
import { db, flashcards } from "@/db";

export interface Sm2Result {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: Date;
}

/**
 * Pure SuperMemo-2 spaced repetition calculation.
 * quality: 0 = Again, 2 = Hard, 4 = Good, 5 = Easy
 */
export function computeSm2Schedule(
  currentEaseFactor: number,
  currentIntervalDays: number,
  currentRepetitions: number,
  quality: number,
  now: Date = new Date()
): Sm2Result {
  const q = Math.max(0, Math.min(5, quality));
  let easeFactor =
    currentEaseFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (easeFactor < 1.3) easeFactor = 1.3;
  easeFactor = Math.round(easeFactor * 100) / 100;

  let repetitions = currentRepetitions;
  let intervalDays = currentIntervalDays;

  if (q < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    repetitions += 1;
    if (repetitions === 1) intervalDays = 1;
    else if (repetitions === 2) intervalDays = 6;
    else intervalDays = Math.round(currentIntervalDays * easeFactor);
  }

  const nextReviewAt = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
  return { easeFactor, intervalDays, repetitions, nextReviewAt };
}

export async function createFlashcardIfMissing(params: {
  userId: number;
  trackId: number;
  subjectId?: number | null;
  topicId?: number | null;
  questionId?: number | null;
  front: string;
  back: string;
  hint?: string | null;
  sourceUrl?: string | null;
  sourceKind: string;
}) {
  const trimmedFront = params.front.trim();
  if (!trimmedFront) return null;

  const [existing] = await db
    .select({ id: flashcards.id })
    .from(flashcards)
    .where(
      and(
        eq(flashcards.userId, params.userId),
        eq(flashcards.trackId, params.trackId),
        eq(flashcards.front, trimmedFront)
      )
    )
    .limit(1);

  if (existing) return existing;

  const [created] = await db
    .insert(flashcards)
    .values({
      userId: params.userId,
      trackId: params.trackId,
      subjectId: params.subjectId ?? null,
      topicId: params.topicId ?? null,
      questionId: params.questionId ?? null,
      front: trimmedFront,
      back: params.back.trim(),
      hint: params.hint ?? null,
      sourceUrl: params.sourceUrl ?? null,
      sourceKind: params.sourceKind,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: new Date(),
    })
    .returning();

  return created;
}
