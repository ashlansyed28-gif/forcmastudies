import { describe, expect, it } from "vitest";
import { computeNextReview, initialRetryEntry, RETRY_INTERVAL_DAYS } from "../lib/spaced-repetition";

describe("Spaced repetition retry queue logic", () => {
  const baseDate = new Date("2026-11-28T12:00:00Z");

  it("starts new mistakes at level 0 (1 day)", () => {
    const entry = initialRetryEntry(baseDate);
    expect(entry.intervalLevel).toBe(0);
    expect(entry.nextReviewDate.toISOString()).toBe("2026-11-29T12:00:00.000Z");
  });

  it("advances through 1, 3, 7, 14 day intervals on consecutive correct answers", () => {
    expect(RETRY_INTERVAL_DAYS).toEqual([1, 3, 7, 14]);

    const step1 = computeNextReview(0, true, baseDate);
    expect(step1.nextIntervalLevel).toBe(1);
    expect(step1.intervalDays).toBe(3);
    expect(step1.shouldRemoveFromQueue).toBe(false);
    expect(step1.nextReviewDate.toISOString()).toBe("2026-12-01T12:00:00.000Z");

    const step2 = computeNextReview(1, true, baseDate);
    expect(step2.nextIntervalLevel).toBe(2);
    expect(step2.intervalDays).toBe(7);
    expect(step2.shouldRemoveFromQueue).toBe(false);

    const step3 = computeNextReview(2, true, baseDate);
    expect(step3.nextIntervalLevel).toBe(3);
    expect(step3.intervalDays).toBe(14);
    expect(step3.shouldRemoveFromQueue).toBe(false);

    const mastered = computeNextReview(3, true, baseDate);
    expect(mastered.shouldRemoveFromQueue).toBe(true);
  });

  it("resets back to level 0 (1 day) on any wrong answer", () => {
    const reset = computeNextReview(3, false, baseDate);
    expect(reset.nextIntervalLevel).toBe(0);
    expect(reset.intervalDays).toBe(1);
    expect(reset.shouldRemoveFromQueue).toBe(false);
    expect(reset.nextReviewDate.toISOString()).toBe("2026-11-29T12:00:00.000Z");
  });
});
