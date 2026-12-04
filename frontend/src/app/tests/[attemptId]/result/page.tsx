"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle, RotateCcw, ArrowLeft, Sparkles } from "lucide-react";

interface ResultData {
  isGuest: boolean;
  result: {
    attempt: {
      id: number;
      title: string;
      status: string;
      score: number;
      totalQuestions: number;
      accuracy: number;
    };
    totalTimeSec: number;
    avgTimePerQuestionSec: number;
    wrongQuestionIds: number[];
    topicBreakdown: Array<{
      topicId: number;
      topicName: string;
      correct: number;
      total: number;
      accuracy: number;
    }>;
    items: Array<{
      questionId: number;
      text: string;
      options: string[];
      correctIndex: number;
      explanation: string;
      topicName: string;
      chosenIndex: number | null;
      isCorrect: boolean;
      timeTakenSec: number;
    }>;
  };
}

export default function TestResultPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = use(params);
  const router = useRouter();
  const [data, setData] = useState<ResultData | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<{
    weakTopics: string[];
    carelessMistakes: string[];
    slowQuestions: string[];
    strengths: string[];
    actionPlan: string[];
  } | null>(null);

  useEffect(() => {
    fetch(`/api/tests/${attemptId}/submit`)
      .then((r) => r.json())
      .then((d) => {
        if (d.inProgress) {
          router.replace(`/tests/${attemptId}`);
          return;
        }
        setData(d);
        fetch("/api/ai/result-analysis", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ attemptId: Number(attemptId) }),
        })
          .then((r) => r.json())
          .then((a) => {
            if (a.analysis) setAiAnalysis(a.analysis);
          })
          .catch(() => {});
      });
  }, [attemptId, router]);

  async function retryMistakes() {
    setRetrying(true);
    try {
      const res = await fetch("/api/tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ retryFromAttemptId: Number(attemptId) }),
      });
      const json = await res.json();
      if (res.ok && json.attemptId) {
        router.push(`/tests/${json.attemptId}`);
      }
    } finally {
      setRetrying(false);
    }
  }

  if (!data?.result) {
    return <div className="min-h-screen flex items-center justify-center text-sm">Loading results...</div>;
  }

  const { attempt, avgTimePerQuestionSec, topicBreakdown, items, wrongQuestionIds } = data.result;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href={data.isGuest ? "/" : "/dashboard"}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {data.isGuest ? "Back to Home" : "Back to Dashboard"}
        </Link>
        {!data.isGuest && wrongQuestionIds.length > 0 && (
          <button
            type="button"
            disabled={retrying}
            onClick={retryMistakes}
            className="h-10 px-4 inline-flex items-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs sm:text-sm font-bold"
          >
            <RotateCcw className="h-4 w-4" />
            {retrying ? "Starting..." : `Retry ${wrongQuestionIds.length} Mistakes`}
          </button>
        )}
      </div>

      {/* Guest Conversion Banner */}
      {data.isGuest && (
        <div className="rounded-2xl border-2 border-blue-500 bg-blue-50 dark:bg-blue-950/40 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="font-extrabold text-base flex items-center gap-2 text-blue-900 dark:text-blue-200">
              <Sparkles className="h-5 w-5 text-blue-600" />
              Sign up to save your result and start your streak.
            </p>
            <p className="text-sm text-blue-800 dark:text-blue-300 mt-0.5">
              Your score ({attempt.score}/{attempt.totalQuestions}) and wrong answers will move into
              your personal account right after signup!
            </p>
          </div>
          <Link
            href="/signup?from=guest"
            className="h-11 px-5 inline-flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shrink-0"
          >
            Sign up & Save Result
          </Link>
        </div>
      )}

      {/* Score Overview */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <p className="text-xs text-slate-500 uppercase font-bold mb-1">
          {attempt.status === "auto_submitted" ? "Time Expired — Auto-Submitted" : "Test Result"}
        </p>
        <h1 className="text-2xl font-extrabold mb-4">{attempt.title}</h1>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-4 text-center">
            <p className="text-xs text-slate-500">Score</p>
            <p className="text-2xl font-black mt-1">
              {attempt.score}/{attempt.totalQuestions}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-4 text-center">
            <p className="text-xs text-slate-500">Accuracy</p>
            <p className="text-2xl font-black mt-1">{attempt.accuracy}%</p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-4 text-center">
            <p className="text-xs text-slate-500">Avg Time / Q</p>
            <p className="text-2xl font-black mt-1">{avgTimePerQuestionSec}s</p>
          </div>
        </div>
      </section>

      {/* AI Result Analysis Cards */}
      {aiAnalysis && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-600" />
              AI Result Analysis & 3-Step Action Plan
            </h2>
            <span className="text-[11px] text-amber-700 dark:text-amber-300">
              AI can make mistakes. Check important answers with your textbook or teacher.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-red-50/70 dark:bg-red-950/30 border border-red-200/70 dark:border-red-900/50 p-3.5">
              <p className="font-bold text-red-800 dark:text-red-300 mb-1">Weak Topics</p>
              <ul className="list-disc pl-4 space-y-0.5 text-xs">
                {aiAnalysis.weakTopics.map((x, i) => <li key={i}>{x}</li>)}
              </ul>
            </div>
            <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 p-3.5">
              <p className="font-bold text-amber-800 dark:text-amber-300 mb-1">Careless Mistakes (Fast & Wrong)</p>
              <ul className="list-disc pl-4 space-y-0.5 text-xs">
                {aiAnalysis.carelessMistakes.map((x, i) => <li key={i}>{x}</li>)}
              </ul>
            </div>
            <div className="rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3.5">
              <p className="font-bold mb-1">Slow Questions</p>
              <ul className="list-disc pl-4 space-y-0.5 text-xs">
                {aiAnalysis.slowQuestions.map((x, i) => <li key={i}>{x}</li>)}
              </ul>
            </div>
            <div className="rounded-xl bg-green-50/70 dark:bg-green-950/30 border border-green-200/70 dark:border-green-900/50 p-3.5">
              <p className="font-bold text-green-800 dark:text-green-300 mb-1">Strengths</p>
              <ul className="list-disc pl-4 space-y-0.5 text-xs">
                {aiAnalysis.strengths.map((x, i) => <li key={i}>{x}</li>)}
              </ul>
            </div>
          </div>

          <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 p-3.5">
            <p className="font-bold text-sm text-blue-900 dark:text-blue-200 mb-1.5">Your 3-Step Action Plan</p>
            <ol className="list-decimal pl-5 space-y-1 text-xs">
              {aiAnalysis.actionPlan.map((step, i) => <li key={i}>{step}</li>)}
            </ol>
          </div>
        </section>
      )}

      {/* Topic-wise Breakdown */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="font-bold text-base mb-3">Topic-wise Breakdown</h2>
        <div className="space-y-2.5">
          {topicBreakdown.map((t) => (
            <div key={t.topicId}>
              <div className="flex justify-between text-sm mb-1">
                <span className="font-medium">{t.topicName}</span>
                <span className="font-bold">
                  {t.correct}/{t.total} ({t.accuracy}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full ${
                    t.accuracy >= 70 ? "bg-green-600" : t.accuracy >= 40 ? "bg-amber-500" : "bg-red-500"
                  }`}
                  style={{ width: `${t.accuracy}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Answer Review */}
      <section className="space-y-3">
        <h2 className="font-bold text-lg">Answer Review & Explanations</h2>
        {items.map((item, idx) => (
          <div
            key={item.questionId}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
          >
            <div className="flex items-center justify-between gap-2 mb-2 text-xs">
              <span className="font-semibold text-slate-500">
                Q{idx + 1} • {item.topicName} • {item.timeTakenSec}s
              </span>
              {item.isCorrect ? (
                <span className="inline-flex items-center gap-1 text-green-600 font-bold">
                  <CheckCircle2 className="h-4 w-4" /> Correct
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-red-600 font-bold">
                  <XCircle className="h-4 w-4" />{" "}
                  {item.chosenIndex === null ? "Skipped" : "Incorrect"}
                </span>
              )}
            </div>

            <p className="font-semibold mb-3">{item.text}</p>

            <div className="space-y-1.5 mb-3">
              {item.options.map((opt, oIdx) => {
                const isRight = oIdx === item.correctIndex;
                const isChosen = oIdx === item.chosenIndex;
                let cls = "border-slate-200 dark:border-slate-800";
                if (isRight) cls = "border-green-500 bg-green-50 dark:bg-green-950/40 font-semibold";
                else if (isChosen) cls = "border-red-500 bg-red-50 dark:bg-red-950/40";
                return (
                  <div key={oIdx} className={`rounded-xl border px-3 py-2 text-sm ${cls}`}>
                    <span className="font-bold mr-2">{String.fromCharCode(65 + oIdx)}.</span>
                    {opt}
                  </div>
                );
              })}
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/50 rounded-xl p-3">
              <strong>Explanation:</strong> {item.explanation}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
