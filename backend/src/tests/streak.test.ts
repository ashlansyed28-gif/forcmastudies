import { describe, expect, it } from "vitest";
import {
  diffCalendarDays,
  evaluateStreakUpdate,
  getDateStringInTimeZone,
  getEffectiveDisplayStreak,
  getSecondsUntilMidnightInTimeZone,
  type StreakState,
} from "../lib/streak";

describe("Streak logic across timezones and midnight boundaries", () => {
  it("formats YYYY-MM-DD accurately in Asia/Kolkata across UTC midnight", () => {
    // 2026-11-28 19:00:00 UTC is 2026-11-29 00:30:00 IST (+05:30)
    const utcMoment = new Date("2026-11-28T19:00:00Z");
    expect(getDateStringInTimeZone(utcMoment, "UTC")).toBe("2026-11-28");
    expect(getDateStringInTimeZone(utcMoment, "Asia/Kolkata")).toBe("2026-11-29");
  });

  it("computes seconds until midnight in Asia/Kolkata", () => {
    // 2026-11-28 18:29:00 UTC => 23:59:00 IST => 60 seconds left
    const justBeforeMidnightIst = new Date("2026-11-28T18:29:00Z");
    expect(getSecondsUntilMidnightInTimeZone(justBeforeMidnightIst, "Asia/Kolkata")).toBe(60);
  });

  it("starts a new streak at 1 on first qualifying action", () => {
    const initial: StreakState = {
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: null,
      freezesAvailable: 0,
      lastFreezeAwardedAtStreak: 0,
    };
    const res = evaluateStreakUpdate(initial, new Date("2026-11-28T10:00:00+05:30"), "Asia/Kolkata");
    expect(res.status).toBe("extended");
    expect(res.nextState.currentStreak).toBe(1);
    expect(res.nextState.longestStreak).toBe(1);
    expect(res.nextState.lastActiveDate).toBe("2026-11-28");
  });

  it("does not double-count two qualifying actions on the same IST day", () => {
    const state: StreakState = {
      currentStreak: 3,
      longestStreak: 5,
      lastActiveDate: "2026-11-28",
      freezesAvailable: 0,
      lastFreezeAwardedAtStreak: 0,
    };
    const res = evaluateStreakUpdate(state, new Date("2026-11-28T23:45:00+05:30"), "Asia/Kolkata");
    expect(res.status).toBe("already_active");
    expect(res.nextState.currentStreak).toBe(3);
  });

  it("extends streak on consecutive day and triggers 7-day milestone + freeze", () => {
    const state: StreakState = {
      currentStreak: 6,
      longestStreak: 6,
      lastActiveDate: "2026-11-27",
      freezesAvailable: 0,
      lastFreezeAwardedAtStreak: 0,
    };
    const res = evaluateStreakUpdate(state, new Date("2026-11-28T00:05:00+05:30"), "Asia/Kolkata");
    expect(res.status).toBe("extended");
    expect(res.nextState.currentStreak).toBe(7);
    expect(res.nextState.longestStreak).toBe(7);
    expect(res.milestoneReached).toBe(7);
    expect(res.freezeAwarded).toBe(true);
    expect(res.nextState.freezesAvailable).toBe(1);
  });

  it("uses 1 streak freeze when exactly 1 calendar day is missed", () => {
    const state: StreakState = {
      currentStreak: 8,
      longestStreak: 8,
      lastActiveDate: "2026-11-26",
      freezesAvailable: 1,
      lastFreezeAwardedAtStreak: 7,
    };
    // Missed Nov 27, active Nov 28 => gap = 2 days
    const res = evaluateStreakUpdate(state, new Date("2026-11-28T09:00:00+05:30"), "Asia/Kolkata");
    expect(res.status).toBe("freeze_used");
    expect(res.nextState.currentStreak).toBe(9);
    expect(res.nextState.freezesAvailable).toBe(0);
  });

  it("breaks and restarts at 1 if 1 day is missed with 0 freezes, or 2+ days are missed", () => {
    const stateNoFreeze: StreakState = {
      currentStreak: 5,
      longestStreak: 12,
      lastActiveDate: "2026-11-26",
      freezesAvailable: 0,
      lastFreezeAwardedAtStreak: 0,
    };
    const res = evaluateStreakUpdate(stateNoFreeze, new Date("2026-11-28T09:00:00+05:30"), "Asia/Kolkata");
    expect(res.status).toBe("broken_and_restarted");
    expect(res.nextState.currentStreak).toBe(1);
    expect(res.nextState.longestStreak).toBe(12);
  });

  it("computes effective display streak and calendar day difference properly", () => {
    expect(diffCalendarDays("2026-11-28", "2026-12-01")).toBe(3);
    const expired: StreakState = {
      currentStreak: 10,
      longestStreak: 10,
      lastActiveDate: "2026-11-25",
      freezesAvailable: 1,
      lastFreezeAwardedAtStreak: 7,
    };
    expect(
      getEffectiveDisplayStreak(expired, new Date("2026-11-28T10:00:00+05:30"), "Asia/Kolkata")
    ).toBe(0);
  });
});
