"use client";

import React, { useEffect, useState } from "react";
import { RotateCcw, CheckCircle2, Flame, Bookmark } from "lucide-react";

interface RetryItem {
  retryId: number;
  intervalLevel: number;
  timesMissed: number;
  questionId: number;
  text: string;
  options: string[];
  explanation: string;
  difficulty: string;
  subjectName: string;
  topicName: string;
}

const LEVEL_LABELS = ["1 day", "3 days", "7 days", "14 days"];

export default function RetryPage() {
  const [dueItems, setDueItems] = useState<RetryItem[]>([]);
  const [totalInQueue, setTotalInQueue] = useState(0);
  const [upcomingCount, setUpcomingCount] = useState(0);
  const [todayRetryCount, setTodayRetryCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    correctIndex: number;
    explanation: string;
    nextIntervalDays: number;
    mastered: boolean;
  } | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [savedIds, setSavedIds] = useState<Set<number>>(new Set());

  async function loadQueue() {
    setLoading(true);
    const [res, bmRes] = await Promise.all([fetch("/api/retry"), fetch("/api/bookmarks")]);
    const data = await res.json();
    setDueItems(data.dueItems || []);
    setTotalInQueue(data.totalInQueue ?? 0);
    setUpcomingCount(data.upcomingCount ?? 0);
    setTodayRetryCount(data.todayRetryCount ?? 0);
    if (bmRes.ok) {
      const bmData = await bmRes.json();
      setSavedIds(new Set((bmData.bookmarks || []).map((b: { id: number }) => b.id)));
    }
    setLoading(false);
  }

  async function toggleSave(questionId: number) {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId }),
    });
    if (res.ok) {
      const d = await res.json();
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (d.bookmarked) next.add(questionId);
        else next.delete(questionId);
        return next;
      });
    }
  }

  useEffect(() => {
    loadQueue();
  }, []);

  const current = dueItems[0];

  async function handleSubmitOption(idx: number) {
    if (!current || feedback) return;
    setChosen(idx);
    const res = await fetch("/api/retry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ retryId: current.retryId, chosenIndex: idx }),
    });
    const data = await res.json();
    setFeedback(data);
    setTodayRetryCount((c) => c + 1);
  }

  function nextCard() {
    setFeedback(null);
    setChosen(null);
    setDueItems((prev) => prev.slice(1));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Retry Wrong Answers</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Spaced repetition resurfaces mistakes at 1, 3, 7, and 14 days.
          </p>
        </div>

        <div className="rounded-xl border border-orange-200 dark:border-orange-900 bg-orange-50 dark:bg-orange-950/30 px-4 py-2 text-xs font-bold text-orange-800 dark:text-orange-300 flex items-center gap-2">
          <Flame className="h-4 w-4" />
          Today&apos;s Retries: {Math.min(10, todayRetryCount)} / 10 for Streak
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-center">
          <p className="text-xs text-slate-500">Due Now</p>
          <p className="text-xl font-extrabold mt-1">{dueItems.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-center">
          <p className="text-xs text-slate-500">Scheduled Later</p>
          <p className="text-xl font-extrabold mt-1">{upcomingCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-center">
          <p className="text-xs text-slate-500">Total Active</p>
          <p className="text-xl font-extrabold mt-1">{totalInQueue}</p>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Checking review queue...</p>
      ) : !current ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
          <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto mb-3" />
          <h2 className="text-lg font-bold">All caught up!</h2>
          <p className="text-sm text-slate-500 mt-1">
            You have zero mistakes due right now. Take a mock test to keep sharpening weak areas.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
            <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 font-semibold">
              {current.subjectName} • {current.topicName}
            </span>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 px-2.5 py-0.5 font-bold inline-flex items-center gap-1">
                <RotateCcw className="h-3 w-3" />
                {LEVEL_LABELS[current.intervalLevel] || "1 day"} ({current.timesMissed}x)
              </span>
              <button
                type="button"
                onClick={() => toggleSave(current.questionId)}
                className={`h-8 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 border ${
                  savedIds.has(current.questionId)
                    ? "bg-amber-50 border-amber-300 text-amber-800"
                    : "border-slate-200 dark:border-slate-700 text-slate-600"
                }`}
              >
                <Bookmark
                  className={`h-3.5 w-3.5 ${
                    savedIds.has(current.questionId) ? "fill-amber-500 text-amber-500" : ""
                  }`}
                />
                {savedIds.has(current.questionId) ? "Saved" : "Save"}
              </button>
            </div>
          </div>

          <h2 className="text-lg font-bold mb-4">{current.text}</h2>

          <div className="space-y-2.5">
            {current.options.map((opt, idx) => {
              let cls = "border-slate-200 dark:border-slate-800 hover:border-blue-400";
              if (feedback) {
                if (idx === feedback.correctIndex) {
                  cls = "border-green-500 bg-green-50 dark:bg-green-950/40 font-semibold";
                } else if (idx === chosen) {
                  cls = "border-red-500 bg-red-50 dark:bg-red-950/40";
                }
              }
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => handleSubmitOption(idx)}
                  className={`w-full text-left rounded-xl border-2 px-4 py-3 text-sm ${cls}`}
                >
                  <span className="font-bold mr-2">{String.fromCharCode(65 + idx)}.</span>
                  {opt}
                </button>
              );
            })}
          </div>

          {feedback && (
            <div className="mt-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <p className={`text-sm font-bold ${feedback.isCorrect ? "text-green-600" : "text-red-600"}`}>
                {feedback.mastered
                  ? "Mastered! Removed from retry queue (+10 XP)."
                  : feedback.isCorrect
                  ? `Correct! Next review in ${feedback.nextIntervalDays} days (+10 XP).`
                  : "Incorrect — reset to 1-day interval so you'll see it tomorrow."}
              </p>
              <p className="text-sm text-slate-700 dark:text-slate-300">{feedback.explanation}</p>
              <button
                type="button"
                onClick={nextCard}
                className="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
              >
                Next Question
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
