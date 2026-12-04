import { describe, expect, it } from "vitest";
import {
  computeNextRecurringDueDate,
  getRevisionReminderOffsetsDays,
  isTaskReminderDue,
} from "../lib/tasks/scheduler";
import { computeSm2Schedule } from "../lib/flashcards-sm2";

describe("Task Reminder Scheduler & SM-2 Flashcards", () => {
  it("triggers reminders according to remindBeforeMins offset and suppresses repeats", () => {
    const now = new Date("2026-11-29T10:00:00+05:30");
    const dueIn5Mins = new Date(now.getTime() + 5 * 60_000);
    const dueIn2Hours = new Date(now.getTime() + 120 * 60_000);

    // 10m before offset should fire when due is 5m away
    expect(isTaskReminderDue(dueIn5Mins, 10, null, now)).toBe(true);
    // 10m before offset should NOT fire when due is 2h away
    expect(isTaskReminderDue(dueIn2Hours, 10, null, now)).toBe(false);
    // Once sent, must not fire again
    expect(isTaskReminderDue(dueIn5Mins, 10, now, now)).toBe(false);
  });

  it("advances daily/weekly recurring tasks and provides 1/3/7 day revision cadence", () => {
    const base = new Date("2026-11-29T09:00:00Z");
    const nextDaily = computeNextRecurringDueDate(base, "daily");
    const nextWeekly = computeNextRecurringDueDate(base, "weekly");

    expect(nextDaily?.getTime()).toBe(base.getTime() + 24 * 3600 * 1000);
    expect(nextWeekly?.getTime()).toBe(base.getTime() + 7 * 24 * 3600 * 1000);
    expect(computeNextRecurringDueDate(base, "none")).toBeNull();
    expect(getRevisionReminderOffsetsDays()).toEqual([1, 3, 7]);
  });

  it("computes SM-2 flashcard intervals accurately", () => {
    const r1 = computeSm2Schedule(2.5, 0, 0, 4);
    expect(r1.repetitions).toBe(1);
    expect(r1.intervalDays).toBe(1);

    const r2 = computeSm2Schedule(r1.easeFactor, r1.intervalDays, r1.repetitions, 5);
    expect(r2.repetitions).toBe(2);
    expect(r2.intervalDays).toBe(6);

    const failed = computeSm2Schedule(r2.easeFactor, r2.intervalDays, r2.repetitions, 0);
    expect(failed.repetitions).toBe(0);
    expect(failed.intervalDays).toBe(1);
  });
});
