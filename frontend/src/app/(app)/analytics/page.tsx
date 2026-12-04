"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Clock, Mail, Sparkles, Target, TrendingUp } from "lucide-react";
import { useCourse } from "@/components/providers/CourseProvider";

interface AnalyticsPayload {
  trackSlug: string;
  scoreTrend: Array<{ id: number; label: string; title: string; accuracy: number }>;
  topicMastery: Array<{ topicName: string; accuracy: number; avgTimeSec: number; attempts: number }>;
  subjectMastery: Array<{ subjectName: string; accuracy: number; avgTimeSec: number; attempts: number }>;
  strengths: Array<{ topicName: string; accuracy: number }>;
  weaknesses: Array<{ topicName: string; accuracy: number }>;
  timeManagement: {
    avgTimePerQuestionSec: number;
    totalQuestionsAnswered: number;
    testsCompleted: number;
    weeklyFocusMinutes: number;
    weeklyFocusSessions: number;
  };
  weeklyReport: {
    testsCompletedThisWeek: number;
    tasksDoneThisWeek: number;
    focusMinutesThisWeek: number;
    weeklyXp: number;
    totalWorldStars: number;
  };
}

export default function AnalyticsPage() {
  const { trackSlug, openQuickTask } = useCourse();
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [sendingReport, setSendingReport] = useState(false);
  const [reportNotice, setReportNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/analytics")
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, [trackSlug]);

  async function emailWeeklyReport() {
    setSendingReport(true);
    try {
      const res = await fetch("/api/cron/weekly-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selfDigest: true }),
      });
      const json = await res.json();
      setReportNotice(json.message || "Weekly report sent & saved to Notifications!");
    } finally {
      setSendingReport(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-10 w-60 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-44 rounded-3xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-48 rounded-3xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  return (
    <div className="max-w-md md:max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-[#7C6CF6]" />
            {trackSlug.toUpperCase()} Analytics & Weekly Report
          </h1>
          <p className="text-xs text-slate-500">
            Strictly scoped to {trackSlug.toUpperCase()} tests, game levels, focus hours & tasks.
          </p>
        </div>
        <button
          type="button"
          disabled={sendingReport}
          onClick={emailWeeklyReport}
          className="h-10 px-4 rounded-full bg-[#7C6CF6] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
        >
          <Mail className="h-3.5 w-3.5" />
          {sendingReport ? "Generating..." : "Send Weekly Report"}
        </button>
      </div>

      {reportNotice && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-900">
          {reportNotice}
        </div>
      )}

      {/* Weekly Progress Report Summary */}
      <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: "Tests This Week", value: data.weeklyReport.testsCompletedThisWeek },
          { label: "Tasks Completed", value: data.weeklyReport.tasksDoneThisWeek },
          { label: "Focus Time", value: `${data.weeklyReport.focusMinutesThisWeek}m` },
          { label: "Weekly XP", value: data.weeklyReport.weeklyXp },
          { label: "World Stars", value: `${data.weeklyReport.totalWorldStars}★` },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 text-center"
          >
            <p className="text-[11px] font-bold text-slate-400">{k.label}</p>
            <p className="text-xl font-black text-[#5B4CE0] mt-0.5 tabular-nums">{k.value}</p>
          </div>
        ))}
      </section>

      {/* Score Trend Bar Chart */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold text-sm flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4 text-[#7C6CF6]" /> Accuracy Progress Over Time
          </h2>
          <span className="text-xs font-bold text-slate-500 inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" /> Avg {data.timeManagement.avgTimePerQuestionSec}s/Q
          </span>
        </div>
        {data.scoreTrend.length === 0 ? (
          <p className="text-xs text-slate-500">Complete a mock test to plot your accuracy trend.</p>
        ) : (
          <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 items-end h-36 pt-2">
            {data.scoreTrend.map((pt) => (
              <div key={pt.id} className="flex flex-col items-center justify-end h-full gap-1">
                <span className="text-[10px] font-bold">{pt.accuracy}%</span>
                <div
                  className="w-full max-w-8 rounded-t-xl bg-gradient-to-t from-[#7C6CF6] to-[#B4A7FA]"
                  style={{ height: `${Math.max(12, pt.accuracy)}%` }}
                />
                <span className="text-[9px] text-slate-400 truncate max-w-full">{pt.label}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Subject Mastery & Strengths vs Weaknesses */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h2 className="font-extrabold text-sm flex items-center gap-1.5">
            <Target className="h-4 w-4 text-emerald-600" /> Subject Accuracy Breakdown
          </h2>
          {data.subjectMastery.length === 0 ? (
            <p className="text-xs text-slate-500">Answer subject questions to track subject accuracy.</p>
          ) : (
            <div className="space-y-2.5">
              {data.subjectMastery.map((s) => (
                <div key={s.subjectName} className="space-y-1 text-xs">
                  <div className="flex justify-between font-bold">
                    <span className="truncate pr-2">{s.subjectName}</span>
                    <span>
                      {s.accuracy}% ({s.avgTimeSec}s/Q)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        s.accuracy >= 75 ? "bg-emerald-500" : s.accuracy >= 50 ? "bg-amber-500" : "bg-rose-500"
                      }`}
                      style={{ width: `${s.accuracy}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h2 className="font-extrabold text-sm flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-amber-500" /> Strengths vs Weaknesses
          </h2>
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase text-emerald-700">Strong Topics</p>
            {data.strengths.length === 0 ? (
              <p className="text-xs text-slate-400">Score 75%+ on topics to unlock strengths.</p>
            ) : (
              data.strengths.map((s) => (
                <div key={s.topicName} className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 px-3 py-1.5 text-xs font-bold flex justify-between">
                  <span className="truncate">{s.topicName}</span>
                  <span>{s.accuracy}%</span>
                </div>
              ))
            )}

            <p className="text-[11px] font-bold uppercase text-rose-700 pt-2">Weak Topics</p>
            {data.weaknesses.length === 0 ? (
              <p className="text-xs text-slate-400">No weak topics flagged right now!</p>
            ) : (
              data.weaknesses.map((w) => (
                <div
                  key={w.topicName}
                  className="rounded-xl bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs font-bold flex items-center justify-between gap-2"
                >
                  <span className="truncate">{w.topicName} ({w.accuracy}%)</span>
                  <button
                    type="button"
                    onClick={() =>
                      openQuickTask({
                        title: `Fix Weak Topic: ${w.topicName}`,
                        sourceType: "weak_topic",
                      })
                    }
                    className="h-7 px-2.5 rounded-full bg-white text-[#5B4CE0] text-[10px] font-extrabold shrink-0"
                  >
                    + Add Task
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
