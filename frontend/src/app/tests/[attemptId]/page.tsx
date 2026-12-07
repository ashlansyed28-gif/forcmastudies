"use client";

import React, { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Flag, Star, ChevronLeft, ChevronRight, CheckSquare, Maximize2 } from "lucide-react";

interface TestQuestion {
  questionId: number;
  orderIndex: number;
  text: string;
  options: string[];
  difficulty: string;
  subjectName: string;
  topicName: string;
  chosenIndex: number | null;
  isMarkedReview: boolean;
  isBookmarked: boolean;
}

interface AttemptInfo {
  id: number;
  title: string;
  status: string;
  endsAt: string;
  totalQuestions: number;
  isGuest: boolean;
  config?: { perSectionSeconds?: number };
}

function formatSec(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function TestRunnerPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = use(params);
  const router = useRouter();

  const [attempt, setAttempt] = useState<AttemptInfo | null>(null);
  const [questions, setQuestions] = useState<TestQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [sectionElapsed, setSectionElapsed] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastQuestionSwitchRef = useRef<number>(Date.now());
  const deadlineMsRef = useRef<number | null>(null);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    fetch(`/api/tests/${attemptId}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not load test");
          return;
        }
        if (data.expired || data.attempt?.status !== "in_progress") {
          router.replace(`/tests/${attemptId}/result`);
          return;
        }
        const safeQuestions = (Array.isArray(data.questions) ? data.questions : []).filter(
          (q: TestQuestion) => {
            const valid =
              Boolean(q) &&
              typeof q.questionId === "number" &&
              typeof q.text === "string" &&
              q.text.trim().length > 0 &&
              Array.isArray(q.options) &&
              q.options.length >= 2;
            if (!valid) {
              console.warn("[TestRunner] Skipping malformed question", q);
            }
            return valid;
          }
        );
        const serverLeftSec = Math.max(0, Number(data.remainingSeconds ?? 0));
        deadlineMsRef.current = Date.now() + serverLeftSec * 1000;
        setAttempt(data.attempt);
        setQuestions(safeQuestions);
        setRemainingSeconds(serverLeftSec);
        lastQuestionSwitchRef.current = Date.now();
      })
      .catch(() => setError("Network error loading test."));
  }, [attemptId, router]);

  // Countdown tick anchored to server remainingSeconds so client clock skew never ends the test early
  useEffect(() => {
    if (!attempt || deadlineMsRef.current === null) return;
    const deadlineMs = deadlineMsRef.current;

    const interval = setInterval(() => {
      const left = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
      setRemainingSeconds(left);
      setSectionElapsed((s) => s + 1);

      if (left <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        handleSubmit(true);
      }
    }, 1000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  async function persistAnswer(
    q: TestQuestion,
    patch: { chosenIndex?: number | null; isMarkedReview?: boolean }
  ) {
    const now = Date.now();
    const deltaSec = Math.max(0, Math.round((now - lastQuestionSwitchRef.current) / 1000));
    lastQuestionSwitchRef.current = now;

    setQuestions((prev) =>
      prev.map((item) => (item.questionId === q.questionId ? { ...item, ...patch } : item))
    );

    const res = await fetch(`/api/tests/${attemptId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questionId: q.questionId,
        chosenIndex: patch.chosenIndex,
        isMarkedReview: patch.isMarkedReview,
        timeTakenSec: deltaSec,
      }),
    });

    if (res.status === 409) {
      router.replace(`/tests/${attemptId}/result`);
    }
  }

  async function toggleBookmark(questionId: number) {
    if (attempt?.isGuest) return;
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId }),
    });
    if (res.ok) {
      const data = await res.json();
      setQuestions((prev) =>
        prev.map((q) => (q.questionId === questionId ? { ...q, isBookmarked: data.bookmarked } : q))
      );
    }
  }

  async function handleSubmit(isAuto = false) {
    if (submitting) return;
    setSubmitting(true);
    try {
      await fetch(`/api/tests/${attemptId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ auto: isAuto }),
      });
      router.replace(`/tests/${attemptId}/result`);
    } finally {
      setSubmitting(false);
    }
  }

  if (error) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center p-4">
        <div className="max-w-md rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-red-700">
          {error}
        </div>
      </div>
    );
  }

  if (!attempt || questions.length === 0) {
    return <div className="min-h-[100dvh] flex items-center justify-center text-sm">Loading test...</div>;
  }

  const currentQ = questions[currentIndex];
  const answeredCount = questions.filter((q) => q.chosenIndex !== null).length;
  const perSecLimit = attempt.config?.perSectionSeconds || 0;
  const urgent = remainingSeconds <= 60;

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 flex flex-col overflow-x-clip pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      {/* Top Bar with Server Timer */}
      <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top)] border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 sm:px-4 py-2.5">
        <div className="mx-auto max-w-5xl flex items-center justify-between gap-2 sm:gap-3">
          <div className="min-w-0">
            <h1 className="font-bold text-sm sm:text-base truncate">{attempt.title}</h1>
            <p className="text-xs text-slate-500">
              Question {currentIndex + 1} of {questions.length} • {answeredCount} answered
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (typeof document === "undefined") return;
                if (!document.fullscreenElement) {
                  document.documentElement.requestFullscreen?.().catch(() => {});
                } else {
                  document.exitFullscreen?.().catch(() => {});
                }
              }}
              aria-label="Toggle Exam Fullscreen"
              className="hidden sm:inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            {perSecLimit > 0 && (
              <span className="hidden sm:inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold tabular-nums">
                Pace: {sectionElapsed}s / {perSecLimit}s
              </span>
            )}
            <span
              className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-extrabold tabular-nums ${
                urgent
                  ? "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                  : "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
              }`}
            >
              <Clock className="h-4 w-4" />
              {formatSec(remainingSeconds)}
            </span>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="min-h-[44px] px-3.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs sm:text-sm font-bold"
            >
              Submit
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 grid grid-cols-1 lg:grid-cols-3 gap-5 p-4">
        {/* Question Area */}
        <section className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 font-semibold">
                  {currentQ.topicName}
                </span>
                <span className="uppercase text-slate-500">{currentQ.difficulty}</span>
              </div>

              <div className="flex items-center gap-1.5">
                {!attempt.isGuest && (
                  <button
                    type="button"
                    onClick={() => toggleBookmark(currentQ.questionId)}
                    aria-label="Save question"
                    className={`min-h-[44px] px-3 inline-flex items-center gap-1 rounded-lg text-xs font-semibold border ${
                      currentQ.isBookmarked
                        ? "border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        currentQ.isBookmarked ? "fill-amber-400 text-amber-400" : "text-slate-400"
                      }`}
                    />
                    {currentQ.isBookmarked ? "Saved" : "Save"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    persistAnswer(currentQ, { isMarkedReview: !currentQ.isMarkedReview })
                  }
                  className={`min-h-[44px] px-3 inline-flex items-center gap-1 rounded-lg text-xs font-semibold border ${
                    currentQ.isMarkedReview
                      ? "border-purple-500 bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300"
                      : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {currentQ.isMarkedReview ? "Marked" : "Review"}
                </button>
              </div>
            </div>

            <h2 className="text-lg font-bold leading-snug mb-5">{currentQ.text}</h2>

            <div className="space-y-2.5">
              {currentQ.options.map((opt, idx) => {
                const selected = currentQ.chosenIndex === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => persistAnswer(currentQ, { chosenIndex: idx })}
                    className={`w-full text-left rounded-xl border-2 px-4 py-3.5 text-sm transition-colors ${
                      selected
                        ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40 font-semibold"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                    }`}
                  >
                    <span className="font-bold mr-2.5">{String.fromCharCode(65 + idx)}.</span>
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-6 mt-6 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => {
                setCurrentIndex((i) => Math.max(0, i - 1));
                setSectionElapsed(0);
                lastQuestionSwitchRef.current = Date.now();
              }}
              className="h-11 px-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>

            <button
              type="button"
              onClick={() => persistAnswer(currentQ, { chosenIndex: null })}
              className="text-xs font-semibold text-slate-500 hover:underline"
            >
              Clear choice
            </button>

            <button
              type="button"
              disabled={currentIndex >= questions.length - 1}
              onClick={() => {
                setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
                setSectionElapsed(0);
                lastQuestionSwitchRef.current = Date.now();
              }}
              className="h-11 px-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* Question Palette */}
        <aside className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 h-fit">
          <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
            <CheckSquare className="h-4 w-4" />
            Question Palette
          </h3>
          <div className="grid grid-cols-5 gap-2 mb-4">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIndex;
              let color =
                "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-transparent";
              if (q.isMarkedReview) {
                color = "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200 border-purple-400";
              } else if (q.chosenIndex !== null) {
                color = "bg-green-600 text-white border-green-600";
              }
              return (
                <button
                  key={q.questionId}
                  type="button"
                  onClick={() => {
                    setCurrentIndex(idx);
                    setSectionElapsed(0);
                    lastQuestionSwitchRef.current = Date.now();
                  }}
                  className={`min-h-[44px] rounded-xl border text-xs font-bold relative ${color} ${
                    isCurrent ? "ring-2 ring-blue-600 ring-offset-1" : ""
                  }`}
                >
                  {idx + 1}
                  {q.isBookmarked && (
                    <span className="absolute -top-1 -right-1 text-[10px]">⭐</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
            <p className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-green-600 inline-block" /> Answered ({answeredCount})
            </p>
            <p className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-slate-200 dark:bg-slate-700 inline-block" /> Unanswered (
              {questions.length - answeredCount})
            </p>
            <p className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-purple-300 inline-block" /> Marked for review
            </p>
          </div>
        </aside>
      </main>

      {/* Confirm Submit Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto scroll-touch rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <h2 className="text-lg font-bold mb-2">Submit Mock Test?</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">
              You answered <strong>{answeredCount}</strong> out of{" "}
              <strong>{questions.length}</strong> questions. Unanswered questions score 0.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="flex-1 h-11 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
              >
                Keep Testing
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit(false)}
                className="flex-1 h-11 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-bold"
              >
                {submitting ? "Submitting..." : "Confirm Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
