"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Award, CheckCircle2 } from "lucide-react";

interface LessonCard {
  id: string;
  type: "concept" | "example" | "quiz";
  title: string;
  body: string;
  question?: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
}

interface LessonDetail {
  id: number;
  title: string;
  subjectName: string;
  topicName: string;
  cards: LessonCard[];
}

export default function LessonPlayerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [cardIdx, setCardIdx] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [completed, setCompleted] = useState(false);
  const [certCode, setCertCode] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/lessons/${id}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.lesson) {
          setLesson(d.lesson);
          setCardIdx(Math.min(d.progress?.currentCard ?? 0, (d.lesson.cards?.length || 1) - 1));
          setCompleted(Boolean(d.progress?.completedAt));
        }
      });
  }, [id]);

  async function saveProgress(nextIdx: number, isDone: boolean) {
    const res = await fetch(`/api/lessons/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentCard: nextIdx, completed: isDone }),
    });
    const data = await res.json();
    if (data.completed) setCompleted(true);
    if (data.certificateIssued?.verifyCode) setCertCode(data.certificateIssued.verifyCode);
  }

  if (!lesson) {
    return <p className="text-sm text-slate-500">Loading lesson...</p>;
  }

  const cards = lesson.cards || [];
  const card = cards[cardIdx];
  const isLast = cardIdx >= cards.length - 1;

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <Link
          href="/lessons"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> All Lessons
        </Link>
        <span className="text-xs font-semibold text-slate-500">
          Card {cardIdx + 1} / {cards.length}
        </span>
      </div>

      {/* Reel-style progress segments */}
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cards.length}, minmax(0, 1fr))` }}>
        {cards.map((c, idx) => (
          <div
            key={c.id}
            className={`h-1.5 rounded-full ${
              idx <= cardIdx ? "bg-blue-600" : "bg-slate-200 dark:bg-slate-800"
            }`}
          />
        ))}
      </div>

      {card && (
        <article className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 min-h-[340px] flex flex-col justify-between shadow-sm">
          <div>
            <span className="inline-block rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-[11px] font-bold uppercase tracking-wider mb-3">
              {card.type}
            </span>
            <h1 className="text-xl font-extrabold mb-3">{card.title}</h1>
            <p className="whitespace-pre-wrap text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-300">
              {card.body}
            </p>

            {card.type === "quiz" && card.question && card.options && (
              <div className="mt-5 space-y-2.5">
                <p className="font-bold text-sm">{card.question}</p>
                {card.options.map((opt, oIdx) => {
                  const chosen = quizAnswers[card.id];
                  const answered = chosen !== undefined;
                  let cls = "border-slate-200 dark:border-slate-700";
                  if (answered) {
                    if (oIdx === card.correctIndex) {
                      cls = "border-green-500 bg-green-50 dark:bg-green-950/40 font-semibold";
                    } else if (oIdx === chosen) {
                      cls = "border-red-500 bg-red-50 dark:bg-red-950/40";
                    }
                  }
                  return (
                    <button
                      key={oIdx}
                      type="button"
                      disabled={answered}
                      onClick={() => setQuizAnswers((p) => ({ ...p, [card.id]: oIdx }))}
                      className={`w-full text-left rounded-xl border-2 px-3.5 py-2.5 text-sm ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
                {quizAnswers[card.id] !== undefined && card.explanation && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 rounded-xl p-3">
                    {card.explanation}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-6 mt-6 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={cardIdx === 0}
              onClick={() => setCardIdx((i) => Math.max(0, i - 1))}
              className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold inline-flex items-center gap-1 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" /> Prev
            </button>

            {!isLast ? (
              <button
                type="button"
                onClick={() => {
                  const next = cardIdx + 1;
                  setCardIdx(next);
                  saveProgress(next, false);
                }}
                className="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center gap-1"
              >
                Next Card <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => saveProgress(cardIdx, true)}
                className="h-11 px-5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-bold inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="h-4 w-4" />
                {completed ? "Completed ✓" : "Finish & Claim +30 XP"}
              </button>
            )}
          </div>
        </article>
      )}

      {completed && (
        <div className="rounded-2xl border border-green-300 bg-green-50 dark:bg-green-950/40 dark:border-green-800 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Award className="h-6 w-6 text-green-600 shrink-0" />
            <div>
              <p className="text-sm font-bold">Lesson Complete! Streak & XP Updated</p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {certCode
                  ? `Certificate ${certCode} issued!`
                  : "Your completion certificate is ready."}
              </p>
            </div>
          </div>
          <Link
            href="/certificates"
            className="h-9 px-3 rounded-lg bg-green-600 text-white text-xs font-bold inline-flex items-center shrink-0"
          >
            View Certificate
          </Link>
        </div>
      )}
    </div>
  );
}
