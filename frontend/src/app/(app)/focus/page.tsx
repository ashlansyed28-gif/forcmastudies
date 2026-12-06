"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Timer, Sparkles, BellRing, CheckCircle2 } from "lucide-react";
import { useCourse } from "@/components/providers/CourseProvider";
import { formatFocusMMSS } from "@/lib/focus-timer";

interface SubjectOpt {
  id: number;
  name: string;
}

interface SessionRow {
  id: number;
  durationMins: number;
  label: string | null;
  completedAt: string;
  subjectName: string | null;
}

export default function FocusPage() {
  const {
    trackSlug,
    focusTimer,
    startFocusTimer,
    pauseFocusTimer,
    resetFocusTimer,
    setFocusSubject,
    logFocusBlockNow,
  } = useCourse();

  const [subjects, setSubjects] = useState<SubjectOpt[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [totalFocusMins, setTotalFocusMins] = useState(0);
  const [notifPerm, setNotifPerm] = useState<string>("default");
  const [loggingNow, setLoggingNow] = useState(false);

  const loadFocus = useCallback(async () => {
    const res = await fetch("/api/pomodoro");
    if (!res.ok) return;
    const d = await res.json();
    const list: SubjectOpt[] = d.subjects || [];
    setSubjects(list);
    setSessions(d.sessions || []);
    setTotalFocusMins(d.totalFocusMins || 0);
    if (!focusTimer.subjectId && list[0]) {
      setFocusSubject(String(list[0].id), list[0].name);
    }
  }, [focusTimer.subjectId, setFocusSubject]);

  useEffect(() => {
    loadFocus();
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifPerm(Notification.permission);
    }
  }, [loadFocus]);

  // Reload session history automatically when background timer finishes a block
  useEffect(() => {
    if (focusTimer.lastCompleted) {
      loadFocus();
    }
  }, [focusTimer.lastCompleted, loadFocus]);

  async function enableAlerts() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const p = await Notification.requestPermission();
    setNotifPerm(p);
  }

  function handleToggleRun() {
    if (focusTimer.status === "running") {
      pauseFocusTimer();
    } else {
      const selSub = subjects.find((s) => String(s.id) === focusTimer.subjectId);
      startFocusTimer({
        presetMins: focusTimer.presetMins,
        subjectId: focusTimer.subjectId,
        subjectName: selSub?.name || focusTimer.subjectName,
      });
    }
  }

  const totalSec = Math.max(1, focusTimer.presetMins * 60);
  const pct = Math.max(
    0,
    Math.min(100, Math.round(((totalSec - focusTimer.secondsLeft) / totalSec) * 100))
  );
  const timeDisplay = formatFocusMMSS(focusTimer.secondsLeft);

  return (
    <div className="max-w-md md:max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Timer className="h-6 w-6 text-[#7C6CF6]" />
            {trackSlug.toUpperCase()} Pomodoro Focus Timer
          </h1>
          <p className="text-xs text-slate-500">
            Keep studying anywhere in the app or switch tabs—your wall-clock timer keeps running in
            the background.
          </p>
        </div>

        {notifPerm !== "granted" && (
          <button
            type="button"
            onClick={enableAlerts}
            className="h-9 px-3 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold inline-flex items-center gap-1.5"
          >
            <BellRing className="h-3.5 w-3.5 text-[#7C6CF6]" />
            Enable Background Alert
          </button>
        )}
      </div>

      {focusTimer.lastCompleted && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>
            Last sprint logged: {focusTimer.lastCompleted.mins} mins (+{focusTimer.lastCompleted.xpEarned} XP)
          </span>
        </div>
      )}

      <section className="rounded-[30px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5 text-center">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EFEAFE] dark:bg-violet-950/60 text-[#5B4CE0] dark:text-violet-200 px-3 py-1 text-[11px] font-extrabold">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>
            {focusTimer.status === "running"
              ? "Running in Background — safe to switch pages/tabs"
              : focusTimer.status === "paused"
                ? "Paused — progress preserved"
                : "Background Wall-Clock Ready"}
          </span>
        </div>

        <div className="flex justify-center gap-2">
          {[15, 25, 50].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => resetFocusTimer(m)}
              className={`h-9 px-4 rounded-full text-xs font-extrabold ${
                focusTimer.presetMins === m
                  ? "bg-[#7C6CF6] text-white"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              {m} Min
            </button>
          ))}
        </div>

        <div className="mx-auto max-w-xs">
          <label className="text-[11px] font-bold text-slate-500 block mb-1">
            Tag {trackSlug.toUpperCase()} Subject
          </label>
          <select
            value={focusTimer.subjectId}
            onChange={(e) => {
              const id = e.target.value;
              const name = subjects.find((s) => String(s.id) === id)?.name || "";
              setFocusSubject(id, name);
            }}
            className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-bold"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="py-2">
          <p className="text-5xl font-black tracking-tight tabular-nums text-slate-900 dark:text-white">
            {timeDisplay}
          </p>
          <div className="mt-4 h-2.5 w-full max-w-xs mx-auto rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#7C6CF6] transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={handleToggleRun}
            className="h-12 px-7 rounded-full bg-[#7C6CF6] hover:bg-[#6A59E6] text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-md"
          >
            {focusTimer.status === "running" ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            {focusTimer.status === "running"
              ? "Pause"
              : focusTimer.status === "paused"
                ? "Resume Focus"
                : "Start Focus"}
          </button>
          <button
            type="button"
            onClick={() => resetFocusTimer(focusTimer.presetMins)}
            className="h-12 w-12 rounded-full border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center"
            aria-label="Reset timer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={loggingNow}
            onClick={async () => {
              setLoggingNow(true);
              try {
                await logFocusBlockNow(focusTimer.presetMins);
                await loadFocus();
              } finally {
                setLoggingNow(false);
              }
            }}
            className="h-12 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold"
          >
            {loggingNow ? "Logging..." : "Log Complete (+XP)"}
          </button>
        </div>
      </section>

      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold text-sm">Study Time History</h2>
          <span className="rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-3 py-0.5 text-xs font-extrabold">
            Total: {totalFocusMins} mins
          </span>
        </div>
        {sessions.length === 0 ? (
          <p className="text-xs text-slate-500">Complete your first focus block to track hours here.</p>
        ) : (
          <div className="space-y-2 text-xs">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800 p-2.5 font-semibold"
              >
                <span>{s.subjectName || s.label || "Focused Study"}</span>
                <span className="font-extrabold text-[#5B4CE0]">{s.durationMins} min</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
