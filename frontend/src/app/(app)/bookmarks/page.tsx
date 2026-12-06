"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Eye,
  ExternalLink,
  Play,
  Sparkles,
  Trash2,
} from "lucide-react";

interface BookmarkItem {
  bookmarkId: number;
  id: number;
  text: string;
  questionType?: string;
  options: string[];
  correctIndex: number;
  modelAnswer?: string | null;
  explanation: string;
  topperTip?: string | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
  difficulty: string;
  yearTag: string;
  subjectId: number;
  subjectName: string;
  topicName: string;
}

export default function BookmarksPage() {
  const [items, setItems] = useState<BookmarkItem[]>([]);
  const [difficulty, setDifficulty] = useState("all");
  const [loading, setLoading] = useState(true);

  // Per-card interactive re-attempt state
  const [selectedOptions, setSelectedOptions] = useState<Record<number, number | null>>({});
  const [revealedSolution, setRevealedSolution] = useState<Record<number, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);

  // Focused 1-by-1 Saved Quiz Runner state
  const [quizMode, setQuizMode] = useState(false);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizChosen, setQuizChosen] = useState<number | null>(null);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (difficulty !== "all") params.set("difficulty", difficulty);
      const res = await fetch(`/api/bookmarks?${params.toString()}`);
      const data = await res.json();
      setItems(data.bookmarks || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [difficulty]);

  async function removeBookmark(questionId: number) {
    await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId }),
    });
    setItems((prev) => prev.filter((i) => i.id !== questionId));
    setToast("Removed from Saved Questions.");
    setTimeout(() => setToast(null), 2000);
  }

  async function handleAttemptOption(q: BookmarkItem, optIdx: number) {
    if (selectedOptions[q.id] !== undefined && selectedOptions[q.id] !== null) return;
    const isCorrect = optIdx === q.correctIndex;
    setSelectedOptions((prev) => ({ ...prev, [q.id]: optIdx }));
    setRevealedSolution((prev) => ({ ...prev, [q.id]: true }));

    try {
      const res = await fetch("/api/bookmarks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: q.id, isCorrect }),
      });
      if (res.ok) {
        const d = await res.json();
        setToast(
          isCorrect
            ? `Correct! (+${d.xpEarned || 5} XP)`
            : `Review the solution below (+${d.xpEarned || 2} XP)`
        );
        setTimeout(() => setToast(null), 2200);
      }
    } catch {
      // non-blocking
    }
  }

  function resetCardAttempt(questionId: number) {
    setSelectedOptions((prev) => {
      const copy = { ...prev };
      delete copy[questionId];
      return copy;
    });
    setRevealedSolution((prev) => ({ ...prev, [questionId]: false }));
  }

  function startSavedQuiz() {
    setQuizMode(true);
    setQuizIdx(0);
    setQuizChosen(null);
    setQuizCorrectCount(0);
    setQuizFinished(false);
  }

  async function answerQuizStep(optIdx: number) {
    const q = items[quizIdx];
    if (!q || quizChosen !== null) return;
    setQuizChosen(optIdx);
    const isCorrect = optIdx === q.correctIndex;
    if (isCorrect) setQuizCorrectCount((c) => c + 1);
    fetch("/api/bookmarks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: q.id, isCorrect }),
    }).catch(() => {});
  }

  return (
    <div className="max-w-md md:max-w-4xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Bookmark className="h-6 w-6 text-[#7C6CF6] fill-[#7C6CF6]" />
            <span>Saved Questions</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Attempt saved questions again anytime — pick an answer to check solution & topper tips!
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="h-10 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-xs font-bold"
          >
            <option value="all">All Levels</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>

          {items.length > 0 && !quizMode && (
            <button
              type="button"
              onClick={startSavedQuiz}
              className="h-10 px-4 rounded-full bg-[#7C6CF6] hover:bg-[#5B4CE0] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs shrink-0"
            >
              <Play className="h-3.5 w-3.5 fill-white" />
              Practice All ({items.length})
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-[#EFEAFE] text-[#5B4CE0] px-4 py-2.5 text-xs font-extrabold flex items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-40 rounded-3xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-40 rounded-3xl bg-slate-200 dark:bg-slate-800" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[26px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            No saved questions yet. Tap <strong>Save</strong> on any question in Question Bank,
            Mock Tests, Test Review, Retry Queue, or Quiz Games!
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link
              href="/questions"
              className="h-10 px-4 rounded-full bg-[#7C6CF6] text-white text-xs font-bold inline-flex items-center"
            >
              Browse Question Bank →
            </Link>
            <Link
              href="/tests"
              className="h-10 px-4 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center"
            >
              Take a Mock Test
            </Link>
          </div>
        </div>
      ) : quizMode ? (
        /* Focused Step-by-Step Attempt Mode */
        <section className="rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-sm">
          {quizFinished ? (
            <div className="text-center py-6 space-y-4">
              <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
              <h2 className="text-xl font-extrabold">Saved Practice Complete!</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Score:{" "}
                <strong className="text-[#5B4CE0]">
                  {quizCorrectCount} / {items.length}
                </strong>{" "}
                ({Math.round((quizCorrectCount / items.length) * 100)}%)
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={startSavedQuiz}
                  className="h-10 px-5 rounded-full bg-[#7C6CF6] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Attempt All Again
                </button>
                <button
                  type="button"
                  onClick={() => setQuizMode(false)}
                  className="h-10 px-5 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  Back to Saved List
                </button>
              </div>
            </div>
          ) : (
            (() => {
              const q = items[quizIdx];
              const answered = quizChosen !== null;
              const isCorrect = quizChosen === q.correctIndex;
              return (
                <>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-[#5B4CE0]">
                      Saved Question {quizIdx + 1} / {items.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuizMode(false)}
                      className="text-slate-500 font-bold underline"
                    >
                      Exit Practice
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-2.5 py-0.5 font-bold">
                      {q.subjectName}
                    </span>
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5">
                      {q.topicName}
                    </span>
                  </div>

                  <p className="font-extrabold text-base leading-snug">{q.text}</p>

                  <div className="space-y-2">
                    {q.options.map((opt, oIdx) => {
                      let cls =
                        "border-slate-200 dark:border-slate-700 hover:border-[#7C6CF6]";
                      if (answered) {
                        if (oIdx === q.correctIndex) {
                          cls =
                            "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 font-bold text-emerald-900 dark:text-emerald-200";
                        } else if (oIdx === quizChosen) {
                          cls =
                            "border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200";
                        }
                      }
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          disabled={answered}
                          onClick={() => answerQuizStep(oIdx)}
                          className={`w-full text-left rounded-2xl border-2 px-3.5 py-3 text-sm transition ${cls}`}
                        >
                          <span className="font-black mr-2">{String.fromCharCode(65 + oIdx)}.</span>
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {answered && (
                    <div className="rounded-2xl bg-[#F6F6FA] dark:bg-slate-950/60 p-4 space-y-2 text-xs sm:text-sm">
                      <p className={`font-extrabold flex items-center gap-1.5 ${isCorrect ? "text-emerald-700" : "text-rose-600"}`}>
                        {isCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                        {isCorrect
                          ? "Spot on!"
                          : `Correct Answer: ${String.fromCharCode(65 + q.correctIndex)}. ${q.options[q.correctIndex]}`}
                      </p>
                      <p className="text-slate-700 dark:text-slate-300">
                        <strong>Solution:</strong> {q.explanation}
                      </p>
                      {q.topperTip && (
                        <p className="text-[#5B4CE0] font-semibold text-xs">
                          💡 Topper Tip: {q.topperTip}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (quizIdx + 1 >= items.length) {
                            setQuizFinished(true);
                          } else {
                            setQuizIdx((i) => i + 1);
                            setQuizChosen(null);
                          }
                        }}
                        className="mt-2 w-full h-11 rounded-2xl bg-[#7C6CF6] text-white font-extrabold text-sm"
                      >
                        {quizIdx + 1 >= items.length ? "Finish Saved Practice" : "Next Saved Question →"}
                      </button>
                    </div>
                  )}
                </>
              );
            })()
          )}
        </section>
      ) : (
        /* Interactive Per-Card Re-Attempt List */
        <div className="space-y-4">
          {items.map((q) => {
            const chosen = selectedOptions[q.id];
            const hasAttempted = chosen !== undefined && chosen !== null;
            const showSolution = Boolean(revealedSolution[q.id]) || hasAttempted;
            const isCorrect = hasAttempted && chosen === q.correctIndex;

            return (
              <article
                key={q.id}
                className="rounded-[24px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-2.5 py-0.5 font-bold">
                      {q.subjectName}
                    </span>
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 font-medium">
                      {q.topicName}
                    </span>
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 uppercase font-bold">
                      {q.difficulty}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeBookmark(q.id)}
                    aria-label="Remove from Saved"
                    className="h-9 px-2.5 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-900 text-amber-800 dark:text-amber-200 text-[11px] font-bold shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>

                <p className="font-extrabold text-sm sm:text-base leading-snug">{q.text}</p>

                {/* Interactive Options — tap to attempt before solution appears */}
                {Array.isArray(q.options) && q.options.length > 0 && (
                  <div className="space-y-2">
                    {q.options.map((opt, idx) => {
                      let cls =
                        "border-slate-200 dark:border-slate-800 hover:border-[#7C6CF6]";
                      if (showSolution && idx === q.correctIndex) {
                        cls =
                          "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 font-semibold text-emerald-900 dark:text-emerald-200";
                      } else if (hasAttempted && idx === chosen && idx !== q.correctIndex) {
                        cls =
                          "border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200";
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={hasAttempted}
                          onClick={() => handleAttemptOption(q, idx)}
                          className={`w-full text-left rounded-2xl border-2 px-3.5 py-2.5 text-xs sm:text-sm transition ${cls}`}
                        >
                          <span className="font-black mr-2">{String.fromCharCode(65 + idx)}.</span>
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {hasAttempted || showSolution ? (
                    <button
                      type="button"
                      onClick={() => resetCardAttempt(q.id)}
                      className="h-9 px-3.5 rounded-full bg-[#7C6CF6] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Attempt Again
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedSolution((prev) => ({ ...prev, [q.id]: true }))
                      }
                      className="h-9 px-3.5 rounded-full bg-[#EFEAFE] text-[#5B4CE0] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Eye className="h-3.5 w-3.5" /> Show Answer & Solution
                    </button>
                  )}
                </div>

                {showSolution && (
                  <div className="rounded-2xl bg-[#F6F6FA] dark:bg-slate-950/60 p-4 space-y-2 text-xs sm:text-sm border border-slate-200/70 dark:border-slate-800">
                    {hasAttempted && (
                      <p
                        className={`font-extrabold flex items-center gap-1.5 ${
                          isCorrect ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {isCorrect ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0" />
                        )}
                        {isCorrect ? "Correct Answer!" : "Incorrect — check the solution below:"}
                      </p>
                    )}
                    <p className="font-bold text-emerald-700 dark:text-emerald-400">
                      Answer: {String.fromCharCode(65 + q.correctIndex)}. {q.options[q.correctIndex]}
                    </p>
                    {q.modelAnswer && (
                      <p>
                        <strong>Model Answer:</strong> {q.modelAnswer}
                      </p>
                    )}
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      <strong>Solution:</strong> {q.explanation}
                    </p>
                    {q.topperTip && (
                      <p className="text-xs font-semibold text-[#5B4CE0]">
                        💡 Topper Tip: {q.topperTip}
                      </p>
                    )}
                    {q.sourceUrl && (
                      <a
                        href={q.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-600 underline"
                      >
                        Source: {q.sourceName || q.sourceUrl}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
