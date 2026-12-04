export const RETRY_INTERVAL_DAYS = [1, 3, 7, 14] as const;

export interface SpacedRepetitionResult {
  nextIntervalLevel: number;
  intervalDays: number;
  nextReviewDate: Date;
  shouldRemoveFromQueue: boolean;
}

/**
 * Computes the next spaced-repetition state for a question in retry_queue.
 * - On wrong answer: resets to level 0 (1 day).
 * - On correct answer: advances level (0->1->2->3); once mastered past level 3 (14 days),
 *   marks `shouldRemoveFromQueue: true` so the student clears mastered items.
 */
export function computeNextReview(
  currentLevel: number,
  isCorrect: boolean,
  now: Date = new Date()
): SpacedRepetitionResult {
  if (!isCorrect) {
    const intervalDays = RETRY_INTERVAL_DAYS[0];
    return {
      nextIntervalLevel: 0,
      intervalDays,
      nextReviewDate: addDays(now, intervalDays),
      shouldRemoveFromQueue: false,
    };
  }

  const nextLevel = currentLevel + 1;
  if (nextLevel >= RETRY_INTERVAL_DAYS.length) {
    // Mastered after completing the 14-day interval
    return {
      nextIntervalLevel: RETRY_INTERVAL_DAYS.length - 1,
      intervalDays: RETRY_INTERVAL_DAYS[RETRY_INTERVAL_DAYS.length - 1],
      nextReviewDate: addDays(now, RETRY_INTERVAL_DAYS[RETRY_INTERVAL_DAYS.length - 1]),
      shouldRemoveFromQueue: true,
    };
  }

  const intervalDays = RETRY_INTERVAL_DAYS[nextLevel];
  return {
    nextIntervalLevel: nextLevel,
    intervalDays,
    nextReviewDate: addDays(now, intervalDays),
    shouldRemoveFromQueue: false,
  };
}

export function initialRetryEntry(now: Date = new Date()): {
  intervalLevel: number;
  nextReviewDate: Date;
} {
  return {
    intervalLevel: 0,
    nextReviewDate: addDays(now, RETRY_INTERVAL_DAYS[0]),
  };
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}
