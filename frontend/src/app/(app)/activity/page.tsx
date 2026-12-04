"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download, Trash2, Calendar, Shield } from "lucide-react";

interface ActivityEvent {
  id: number;
  eventType: string;
  referenceId: string | null;
  metadataJson: Record<string, unknown>;
  createdAt: string;
}

interface ActivityResponse {
  events: ActivityEvent[];
  heatmap: Record<string, number>;
  weeklySummary: {
    studyDays: number;
    testsTaken: number;
    avgAccuracy: number | null;
    accuracyChange: number | null;
    xpEarned: number;
    minutesSpent: number;
  };
  resume: {
    testInProgress: { id: number; title: string } | null;
    lastLesson: { lessonId: number; title: string } | null;
    lastNote: { id: number; title: string } | null;
  };
}

const EVENT_LABELS: Record<string, string> = {
  login: "Logged in",
  lesson_started: "Started lesson",
  lesson_completed: "Completed lesson",
  note_opened: "Opened note",
  note_downloaded: "Downloaded note",
  test_started: "Started mock test",
  test_submitted: "Submitted mock test",
  question_answered: "Answered question",
  bookmark_added: "Saved bookmark",
  bookmark_removed: "Removed bookmark",
  retry_attempted: "Practiced retry question",
  streak_extended: "Extended study streak",
  streak_broken: "Streak reset",
  badge_earned: "Earned badge",
};

function build16WeekGrid(heatmap: Record<string, number>) {
  const days: { date: string; count: number }[] = [];
  const today = new Date();
  for (let i = 111; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    days.push({ date: key, count: heatmap[key] ?? 0 });
  }
  return days;
}

export default function ActivityPage() {
  const [data, setData] = useState<ActivityResponse | null>(null);
  const [eventType, setEventType] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (eventType !== "all") params.set("type", eventType);
    if (fromDate) params.set("from", fromDate);
    if (toDate) params.set("to", toDate);
    const res = await fetch(`/api/activity?${params.toString()}`);
    const json = await res.json();
    setData(json);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventType, fromDate, toDate]);

  async function handleClearHistory() {
    if (!confirm("Delete your activity timeline log? Your test scores remain unless you delete your account.")) {
      return;
    }
    await fetch("/api/activity", { method: "DELETE" });
    load();
  }

  const gridDays = build16WeekGrid(data?.heatmap || {});

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">My Activity</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Every study action saved safely across devices. You own and control this history.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/profile/export?format=json"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </a>
          <a
            href="/api/profile/export?format=csv"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
          <button
            type="button"
            onClick={handleClearHistory}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900 px-3 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Log
          </button>
        </div>
      </div>

      {/* Weekly Summary */}
      {data && (
        <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
            <p className="text-xs text-slate-500">Study Days (7d)</p>
            <p className="text-xl font-extrabold mt-1">{data.weeklySummary.studyDays}</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
            <p className="text-xs text-slate-500">Tests Taken</p>
            <p className="text-xl font-extrabold mt-1">{data.weeklySummary.testsTaken}</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
            <p className="text-xs text-slate-500">Accuracy Change</p>
            <p className="text-xl font-extrabold mt-1">
              {data.weeklySummary.accuracyChange === null
                ? "—"
                : `${data.weeklySummary.accuracyChange > 0 ? "+" : ""}${data.weeklySummary.accuracyChange}%`}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
            <p className="text-xs text-slate-500">XP Earned (7d)</p>
            <p className="text-xl font-extrabold mt-1">{data.weeklySummary.xpEarned}</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 col-span-2 sm:col-span-1">
            <p className="text-xs text-slate-500">Time Spent</p>
            <p className="text-xl font-extrabold mt-1">{data.weeklySummary.minutesSpent}m</p>
          </div>
        </section>
      )}

      {/* GitHub-style Calendar Heatmap */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Calendar className="h-4 w-4 text-green-600" />
            16-Week Study Heatmap
          </h2>
          <span className="text-xs text-slate-500">More green = more actions</span>
        </div>
        <div className="grid grid-flow-col grid-rows-7 gap-1.5 overflow-x-auto pb-1">
          {gridDays.map((day) => {
            const bg =
              day.count === 0
                ? "bg-slate-100 dark:bg-slate-800"
                : day.count < 3
                ? "bg-green-200 dark:bg-green-900"
                : day.count < 7
                ? "bg-green-400 dark:bg-green-700"
                : "bg-green-600 dark:bg-green-500";
            return (
              <div
                key={day.date}
                title={`${day.date}: ${day.count} actions`}
                className={`h-3.5 w-3.5 rounded-sm ${bg}`}
              />
            );
          })}
        </div>
      </section>

      {/* Filters + Timeline */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap gap-3 mb-4">
          <select
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
            aria-label="Filter by activity type"
            className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
          >
            <option value="all">All Event Types</option>
            {Object.entries(EVENT_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="From date"
            className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="To date"
            className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
          />
        </div>

        {loading ? (
          <p className="text-sm text-slate-500">Loading timeline...</p>
        ) : !data?.events.length ? (
          <p className="text-sm text-slate-500">No activity events match these filters yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.events.map((ev) => (
              <li key={ev.id} className="py-3 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold">
                    {EVENT_LABELS[ev.eventType] || ev.eventType}
                  </p>
                  {ev.metadataJson && Object.keys(ev.metadataJson).length > 0 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {typeof ev.metadataJson.title === "string"
                        ? ev.metadataJson.title
                        : ev.metadataJson.score !== undefined
                        ? `Score: ${ev.metadataJson.score}/${ev.metadataJson.totalQuestions}`
                        : JSON.stringify(ev.metadataJson)}
                    </p>
                  )}
                </div>
                <span className="text-xs text-slate-400 shrink-0">
                  {new Date(ev.createdAt).toLocaleString("en-IN", {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
        <Shield className="h-4 w-4 text-green-600 shrink-0" />
        <p>
          Privacy guarantee: SkillPrep never sells or shares your study history.{" "}
          <Link href="/privacy" className="underline font-semibold">
            Read Privacy Policy
          </Link>
        </p>
      </div>
    </div>
  );
}
