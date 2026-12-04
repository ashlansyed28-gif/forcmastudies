"use client";

import React, { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Timer, Sparkles } from "lucide-react";
import { useCourse } from "@/components/providers/CourseProvider";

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
  const { trackSlug } = useCourse();
  const [presetMins, setPresetMins] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [subjectId, setSubjectId] = useState<string>("");
  const [subjects, setSubjects] = useState<SubjectOpt[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [totalFocusMins, setTotalFocusMins] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  async function loadFocus() {
    const res = await fetch("/api/pomodoro");
    if (!res.ok) return;
    const d = await res.json();
    setSubjects(d.subjects || []);
    setSessions(d.sessions || []);
    setTotalFocusMins(d.totalFocusMins || 0);
    if (!subjectId && d.subjects?.[0]) {
      setSubjectId(String(d.subjects[0].id));
    }
  }

  useEffect(() => {
    loadFocus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (running && secondsLeft === 0) {
      setRunning(false);
      logFocusSession(presetMins);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, running]);

  async function logFocusSession(mins: number) {
    const res = await fetch("/api/pomodoro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        durationMins: mins,
        subjectId: subjectId ? Number(subjectId) : undefined,
        label: `${mins}m Focus Sprint`,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setToast(`Focus block complete! Logged ${mins} mins (+${d.xpEarned || 15} XP)`);
      await loadFocus();
    }
  }

  function pickPreset(mins: number) {
    setRunning(false);
    setPresetMins(mins);
    setSecondsLeft(mins * 60);
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const pct = Math.round(((presetMins * 60 - secondsLeft) / Math.max(1, presetMins * 60)) * 100);

  return (
    <div className="max-w-md md:max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <Timer className="h-6 w-6 text-[#7C6CF6]" />
          {trackSlug.toUpperCase()} Pomodoro Focus Timer
        </h1>
        <p className="text-xs text-slate-500">
          Tag a subject, stay distraction-free, and feed study hours directly into your Analytics.
        </p>
      </div>

      {toast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <Sparkles className="h-4 w-4" /> {toast}
        </div>
      )}

      <section className="rounded-[30px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm space-y-5 text-center">
        <div className="flex justify-center gap-2">
          {[15, 25, 50].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => pickPreset(m)}
              className={`h-9 px-4 rounded-full text-xs font-extrabold ${
                presetMins === m
                  ? "bg-[#7C6CF6] text-white"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600"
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
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-xs font-bold"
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
            {mm}:{ss}
          </p>
          <div className="mt-4 h-2.5 w-full max-w-xs mx-auto rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#7C6CF6] transition-all duration-1000"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="h-12 px-7 rounded-full bg-[#7C6CF6] hover:bg-[#6A59E6] text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-md"
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {running ? "Pause" : "Start Focus"}
          </button>
          <button
            type="button"
            onClick={() => pickPreset(presetMins)}
            className="h-12 w-12 rounded-full border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center"
            aria-label="Reset timer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => logFocusSession(presetMins)}
            className="h-12 px-4 rounded-full bg-emerald-600 text-white text-xs font-extrabold"
          >
            Log Complete (+XP)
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
