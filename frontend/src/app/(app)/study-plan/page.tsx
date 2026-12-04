"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, Calendar, Clock, ArrowLeft, Bell, Zap, SlidersHorizontal, Flame } from "lucide-react";

interface StudyPlan {
  generatedAt: string;
  lighterMode: boolean;
  hoursPerDay?: number;
  examDate: string | null;
  headline: string;
  days: Array<{
    day: string;
    dateStr?: string;
    subjectId?: number;
    subjectName?: string;
    focus: string;
    tasks: string[];
    minutes: number;
  }>;
}

interface SubjectRow {
  id: number;
  name: string;
  semester: number;
}

interface ExamDateRow {
  subjectId: number;
  examDate: string;
}

function buildScheduleDays() {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const start = new Date(now.getTime() - 4 * 86_400_000);
  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date(start.getTime() + i * 86_400_000);
    const iso = d.toISOString().slice(0, 10);
    return {
      dateNum: d.getDate(),
      iso,
      isToday: iso === todayIso,
      dayShort: d.toLocaleDateString("en-US", { weekday: "short" }),
    };
  });
}

export default function StudyPlanPage() {
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [subjectsList, setSubjectsList] = useState<SubjectRow[]>([]);
  const [examDates, setExamDates] = useState<ExamDateRow[]>([]);
  const [selSubjId, setSelSubjId] = useState<number>(0);
  const [selExamDate, setSelExamDate] = useState("");
  const [hoursPerDay, setHoursPerDay] = useState(3);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const [activeDates, setActiveDates] = useState<string[]>([]);
  const [streakCount, setStreakCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    fetch("/api/study-plan")
      .then((r) => r.json())
      .then((d) => {
        setPlan(d.plan || null);
        if (d.plan?.hoursPerDay) setHoursPerDay(d.plan.hoursPerDay);
        setSubjectsList(d.subjects || []);
        setExamDates(d.examDates || []);
        if (d.subjects?.[0]) setSelSubjId(d.subjects[0].id);
      })
      .finally(() => setLoading(false));

    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => {
        if (d.streak) {
          setActiveDates(d.streak.activeDates || []);
          setStreakCount(d.streak.current || 0);
        }
      })
      .catch(() => {});
  }, []);

  async function saveSubjectExamDate(e: React.FormEvent) {
    e.preventDefault();
    if (!selSubjId || !selExamDate) return;
    setRegenerating(true);
    try {
      const res = await fetch("/api/study-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_exam_date",
          subjectId: selSubjId,
          examDate: selExamDate,
          hoursPerDay,
          syncTasks: true,
        }),
      });
      const data = await res.json();
      if (data.plan) setPlan(data.plan);
      if (data.examDates) setExamDates(data.examDates);
      setSyncNotice("Saved exam date, rebuilt plan, and synced top tasks!");
    } finally {
      setRegenerating(false);
    }
  }

  async function regenerate(lighterMode: boolean) {
    setRegenerating(true);
    try {
      const res = await fetch("/api/study-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lighterMode, hoursPerDay, syncTasks: true }),
      });
      const data = await res.json();
      if (data.plan) setPlan(data.plan);
      setSyncNotice(
        lighterMode
          ? "Switched to Lighter Mode & rescheduled missed tasks!"
          : "Plan refreshed & synced with your Tasks queue!"
      );
    } finally {
      setRegenerating(false);
    }
  }

  const twoWeeks = buildScheduleDays();
  const first7 = twoWeeks.slice(0, 7);
  const activeSet = new Set(activeDates);
  const studiedCount = first7.filter((d) => activeSet.has(d.iso)).length;
  const weeklyPct = Math.min(100, Math.max(20, Math.round(((studiedCount + 1) / 7) * 100)));

  return (
    <div className="max-w-md md:max-w-4xl mx-auto space-y-5">
      {/* Screen 2 Top Bar */}
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard"
          aria-label="Back to Home"
          className="h-10 w-10 rounded-full bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 inline-flex items-center justify-center shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-lg font-extrabold">Lesson schedule</h1>
        <Link
          href="/dashboard#alerts"
          aria-label="Alerts"
          className="h-10 w-10 rounded-full bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 inline-flex items-center justify-center shadow-xs"
        >
          <Bell className="h-4 w-4" />
        </Link>
      </div>

      {/* Screen 2: Factor Frequency + Study Day Hatched Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-base">Factor Frequency</h2>
            <div className="flex gap-1.5">
              <span className="h-8 w-8 rounded-full bg-[#F6F6FA] dark:bg-slate-800 inline-flex items-center justify-center">
                <Zap className="h-3.5 w-3.5" />
              </span>
              <span className="h-8 w-8 rounded-full bg-[#F6F6FA] dark:bg-slate-800 inline-flex items-center justify-center">
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-slate-400">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {twoWeeks.map((d) => {
              const studied = activeSet.has(d.iso);
              return (
                <span
                  key={d.iso}
                  className={`h-9 w-9 mx-auto rounded-full flex items-center justify-center text-xs font-bold relative ${
                    d.isToday
                      ? "bg-[#7C6CF6] text-white shadow-sm"
                      : studied
                      ? "bg-[#D9D2FD] text-[#5B4CE0]"
                      : "bg-[#F6F6FA] dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {d.dateNum}
                  {studied && (
                    <span className="absolute -bottom-1 h-1.5 w-1.5 rounded-full bg-[#1C1C22]" />
                  )}
                </span>
              );
            })}
          </div>

          <div className="rounded-[22px] bg-[#C5B9FA] dark:bg-violet-950/60 p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-extrabold">Weekly Progress</p>
              <p className="text-xs opacity-80">{7 - studiedCount} Days Left</p>
            </div>
            <div className="flex items-center gap-2 bg-white/85 dark:bg-slate-900 rounded-full px-3.5 py-2">
              <div className="w-16 h-2 rounded-full bg-slate-200 overflow-hidden">
                <div className="h-full bg-[#7C6CF6]" style={{ width: `${weeklyPct}%` }} />
              </div>
              <span className="text-xs font-black text-[#5B4CE0]">{weeklyPct}%</span>
            </div>
          </div>
        </section>

        <section className="rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 flex flex-col justify-between shadow-xs">
          <div className="flex items-center gap-3 mb-4">
            <span className="h-9 w-9 rounded-2xl bg-[#EFEAFE] text-[#7C6CF6] inline-flex items-center justify-center">
              <Flame className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-extrabold text-sm">Study Day {streakCount || 1}</h2>
              <p className="text-[11px] text-slate-400">
                {new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2.5 items-end h-44 pt-4">
            {first7.map((d, idx) => {
              const studied = activeSet.has(d.iso);
              const height = d.isToday ? 86 : studied ? 72 : 42 + ((idx * 17) % 35);
              return (
                <div key={d.iso} className="flex flex-col items-center justify-end h-full gap-1.5">
                  {d.isToday ? (
                    <span className="rounded-full bg-[#1C1C22] text-white px-2.5 py-0.5 text-[10px] font-bold">
                      {d.dayShort}
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400">{d.dayShort}</span>
                  )}
                  <div
                    className="w-full max-w-8 rounded-full border border-slate-200/70"
                    style={
                      d.isToday
                        ? { height: `${height}%`, backgroundColor: "#7C6CF6" }
                        : {
                            height: `${height}%`,
                            backgroundImage:
                              "repeating-linear-gradient(135deg, #F3F3F8, #F3F3F8 4px, #E4E4EE 4px, #E4E4EE 7px)",
                          }
                    }
                  />
                  <span className="text-[11px] font-semibold text-slate-400">{d.dateNum}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Per-Subject Exam Dates & Daily Study Hours Config */}
      <form
        onSubmit={saveSubjectExamDate}
        className="rounded-[26px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-extrabold text-sm">Set Exam Dates & Available Hours / Day</h2>
          <Link href="/tasks" className="text-xs font-bold text-[#7C6CF6] hover:underline">
            View Auto-Generated Tasks →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
          <select
            value={selSubjId}
            onChange={(e) => setSelSubjId(Number(e.target.value))}
            className="sm:col-span-2 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 font-semibold"
          >
            {subjectsList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={selExamDate}
            onChange={(e) => setSelExamDate(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 font-semibold"
          />
          <button
            type="submit"
            disabled={regenerating}
            className="h-10 rounded-xl bg-[#7C6CF6] text-white font-extrabold"
          >
            Save Exam Date
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="font-bold text-slate-500">
            Daily Hours: <strong className="text-slate-900 dark:text-white">{hoursPerDay}h/day</strong>
          </label>
          <input
            type="range"
            min={1}
            max={10}
            value={hoursPerDay}
            onChange={(e) => setHoursPerDay(Number(e.target.value))}
            className="accent-[#7C6CF6]"
          />
          {examDates.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {examDates.map((ed) => {
                const subName = subjectsList.find((s) => s.id === ed.subjectId)?.name || "Subject";
                return (
                  <span
                    key={ed.subjectId}
                    className="rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-2.5 py-0.5 font-bold"
                  >
                    {subName}: {ed.examDate}
                  </span>
                );
              })}
            </div>
          )}
        </div>
        {syncNotice && <p className="text-xs font-bold text-emerald-700">{syncNotice}</p>}
      </form>

      {/* Personalized 7-Day Plan */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-extrabold text-base flex items-center gap-2">
          <Calendar className="h-4 w-4 text-[#7C6CF6]" />
          Weekly Personalized Plan
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={regenerating}
            onClick={() => regenerate(false)}
            className="h-9 px-3.5 rounded-full bg-[#7C6CF6] text-white text-xs font-bold inline-flex items-center gap-1"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            type="button"
            disabled={regenerating}
            onClick={() => regenerate(true)}
            className="h-9 px-3.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
          >
            Lighter Mode
          </button>
        </div>
      </div>

      {loading || !plan ? (
        <p className="text-sm text-slate-500">Building your weekly plan...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {plan.days.map((d) => (
            <div
              key={d.day}
              className="rounded-[24px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-extrabold uppercase text-[#7C6CF6]">{d.day}</span>
                <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" /> {d.minutes}m
                </span>
              </div>
              <h3 className="font-bold text-sm mb-2">{d.focus}</h3>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                {d.tasks.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
