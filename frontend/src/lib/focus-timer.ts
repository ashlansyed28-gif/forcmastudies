export type FocusTimerStatus = "idle" | "running" | "paused";

export interface FocusTimerState {
  status: FocusTimerStatus;
  presetMins: number;
  subjectId: string;
  subjectName: string;
  endsAt: number | null;
  pausedRemainingSec: number;
  cycleId: string | null;
}

export const FOCUS_STORAGE_KEY = "sp_focus_timer_v1";

export function createInitialFocusState(presetMins = 25): FocusTimerState {
  return {
    status: "idle",
    presetMins,
    subjectId: "",
    subjectName: "",
    endsAt: null,
    pausedRemainingSec: presetMins * 60,
    cycleId: null,
  };
}

export function computeFocusSecondsLeft(
  state: FocusTimerState,
  nowMs: number = Date.now()
): number {
  if (state.status === "running" && state.endsAt) {
    return Math.max(0, Math.ceil((state.endsAt - nowMs) / 1000));
  }
  if (state.status === "paused") {
    return Math.max(0, state.pausedRemainingSec);
  }
  return Math.max(0, state.presetMins * 60);
}

export function startFocusState(
  prev: FocusTimerState,
  options?: { presetMins?: number; subjectId?: string; subjectName?: string },
  nowMs: number = Date.now()
): FocusTimerState {
  const mins = options?.presetMins ?? prev.presetMins;
  const remainingSec =
    prev.status === "paused" && (!options?.presetMins || options.presetMins === prev.presetMins)
      ? Math.max(1, prev.pausedRemainingSec)
      : mins * 60;

  return {
    status: "running",
    presetMins: mins,
    subjectId: options?.subjectId ?? prev.subjectId,
    subjectName: options?.subjectName ?? prev.subjectName,
    endsAt: nowMs + remainingSec * 1000,
    pausedRemainingSec: remainingSec,
    cycleId: prev.cycleId || `focus-${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
  };
}

export function pauseFocusState(
  prev: FocusTimerState,
  nowMs: number = Date.now()
): FocusTimerState {
  if (prev.status !== "running") return prev;
  const remaining = computeFocusSecondsLeft(prev, nowMs);
  return {
    ...prev,
    status: "paused",
    endsAt: null,
    pausedRemainingSec: remaining,
  };
}

export function resetFocusState(
  prev: FocusTimerState,
  presetMins?: number
): FocusTimerState {
  const mins = presetMins ?? prev.presetMins;
  return {
    ...prev,
    status: "idle",
    presetMins: mins,
    endsAt: null,
    pausedRemainingSec: mins * 60,
    cycleId: null,
  };
}

export function formatFocusMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(clamped / 60)).padStart(2, "0");
  const ss = String(clamped % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}
