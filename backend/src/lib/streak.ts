export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100] as const;
export const DEFAULT_TIMEZONE = "Asia/Kolkata";

export interface StreakState {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null; // YYYY-MM-DD in user's timezone
  freezesAvailable: number;
  lastFreezeAwardedAtStreak: number;
}

export interface StreakEvaluation {
  nextState: StreakState;
  status: "already_active" | "extended" | "freeze_used" | "broken_and_restarted";
  milestoneReached: number | null;
  freezeAwarded: boolean;
}

/**
 * Formats an instant as YYYY-MM-DD in the given IANA timezone.
 */
export function getDateStringInTimeZone(
  date: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : DEFAULT_TIMEZONE;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/**
 * Returns whole calendar days between two YYYY-MM-DD strings (b - a).
 */
export function diffCalendarDays(dateA: string, dateB: string): number {
  const toUtcDays = (str: string) => {
    const [y, m, d] = str.split("-").map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  };
  return toUtcDays(dateB) - toUtcDays(dateA);
}

/**
 * Returns remaining seconds until next midnight in the user's timezone.
 */
export function getSecondsUntilMidnightInTimeZone(
  now: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE
): number {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : DEFAULT_TIMEZONE;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: safeTz,
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(now);

  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0") % 24;
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  const second = Number(parts.find((p) => p.type === "second")?.value ?? "0");

  const elapsedToday = hour * 3600 + minute * 60 + second;
  return Math.max(0, 86_400 - elapsedToday);
}

/**
 * Evaluates a qualifying action on `now` in the user's timezone.
 * Pure function so it can be unit-tested across timezones & midnight boundaries.
 */
export function evaluateStreakUpdate(
  current: StreakState,
  now: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE
): StreakEvaluation {
  const today = getDateStringInTimeZone(now, timeZone);

  if (current.lastActiveDate === today) {
    return {
      nextState: current,
      status: "already_active",
      milestoneReached: null,
      freezeAwarded: false,
    };
  }

  let nextStreak = 1;
  let freezes = current.freezesAvailable;
  let lastFreezeAwardedAtStreak = current.lastFreezeAwardedAtStreak;
  let status: StreakEvaluation["status"] = "extended";

  if (!current.lastActiveDate) {
    nextStreak = 1;
    status = "extended";
  } else {
    const gap = diffCalendarDays(current.lastActiveDate, today);
    if (gap <= 0) {
      // Clock/timezone shift backwards: treat as already active for today
      return {
        nextState: current,
        status: "already_active",
        milestoneReached: null,
        freezeAwarded: false,
      };
    } else if (gap === 1) {
      nextStreak = current.currentStreak + 1;
      status = "extended";
    } else if (gap === 2 && freezes > 0) {
      // One missed day protected by a streak freeze
      freezes -= 1;
      nextStreak = current.currentStreak + 1;
      status = "freeze_used";
    } else {
      nextStreak = 1;
      status = "broken_and_restarted";
      lastFreezeAwardedAtStreak = 0;
    }
  }

  let freezeAwarded = false;
  if (
    nextStreak >= 7 &&
    Math.floor(nextStreak / 7) > Math.floor(lastFreezeAwardedAtStreak / 7)
  ) {
    freezes += 1;
    lastFreezeAwardedAtStreak = nextStreak;
    freezeAwarded = true;
  }

  const longestStreak = Math.max(current.longestStreak, nextStreak);
  const milestoneReached =
    (STREAK_MILESTONES as readonly number[]).includes(nextStreak) ? nextStreak : null;

  return {
    nextState: {
      currentStreak: nextStreak,
      longestStreak,
      lastActiveDate: today,
      freezesAvailable: freezes,
      lastFreezeAwardedAtStreak,
    },
    status,
    milestoneReached,
    freezeAwarded,
  };
}

/**
 * Checks whether a stored streak has expired (missed > 1 day without freeze) when viewing dashboard.
 */
export function getEffectiveDisplayStreak(
  state: StreakState,
  now: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE
): number {
  if (!state.lastActiveDate || state.currentStreak === 0) return 0;
  const today = getDateStringInTimeZone(now, timeZone);
  const gap = diffCalendarDays(state.lastActiveDate, today);
  if (gap <= 1) return state.currentStreak;
  if (gap === 2 && state.freezesAvailable > 0) return state.currentStreak;
  return 0;
}

export function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
