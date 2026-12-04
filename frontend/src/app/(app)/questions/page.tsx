"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Star, Flame, Eye, Flag, Sparkles, ExternalLink } from "lucide-react";

interface QuestionItem {
  id: number;
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: string;
  yearTag: string;
  frequencyCount: number;
  topperTip?: string | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
  asOfDate?: string | null;
  effectiveDate?: string | null;
  isNewThisWeek?: boolean;
  updatedAt?: string;
  subjectName: string;
  topicName: string;
  isBookmarked: boolean;
  highPriority: boolean;
}

interface CourseSubject {
  id: number;
  name: string;
  topicCount: number;
  questionCount: number;
  topics: Array<{
    id: number;
    name: string;
    questionCount: number;
    isImportant: boolean;
    isStarred: boolean;
  }>;
}

function QuestionBankInner() {
  const params = useSearchParams();
  const initialTrack = params.get("track") || "";
  const initialSubject = params.get("subjectId") || "all";
  const initialTopic = params.get("topicId") || "all";
  const initialView = params.get("view");

  const [trackSlug, setTrackSlug] = useState(initialTrack || "bcom");
  const [courseSubjects, setCourseSubjects] = useState<CourseSubject[]>([]);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [subjectId, setSubjectId] = useState(initialSubject);
  const [topicId, setTopicId] = useState(initialTopic);
  const [difficulty, setDifficulty] = useState("all");
  const [view, setView] = useState<"all" | "repeated" | "updated">(
    initialView === "updated" ? "updated" : initialView === "repeated" ? "repeated" : "all"
  );
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [reportTargetId, setReportTargetId] = useState<number | null>(null);
  const [reportReason, setReportReason] = useState<"wrong_answer" | "outdated_rule" | "typo" | "unclear">("wrong_answer");
  const [reportDetails, setReportDetails] = useState("");
  const [reportNotice, setReportNotice] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  // Load structured Course -> Subjects -> Topics hierarchy
  useEffect(() => {
    fetch(`/api/courses?track=${encodeURIComponent(trackSlug)}`)
      .then((r) => r.json())
      .then((d) => {
        setCourseSubjects(d.subjects || []);
      });
  }, [trackSlug]);

  // Load filtered questions
  useEffect(() => {
    const q = new URLSearchParams({
      track: trackSlug,
      subjectId,
      topicId,
      difficulty,
      view: view === "updated" ? "all" : view,
      page: String(page),
    });
    fetch(`/api/questions?${q.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        const list: QuestionItem[] = d.questions || [];
        setQuestions(
          view === "updated" ? list.filter((item) => item.isNewThisWeek || item.asOfDate) : list
        );
        setHasMore(Boolean(d.hasMore));
      });
  }, [trackSlug, subjectId, topicId, difficulty, view, page]);

  async function toggleBookmark(questionId: number) {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId }),
    });
    const data = await res.json();
    setQuestions((prev) =>
      prev.map((q) => (q.id === questionId ? { ...q, isBookmarked: data.bookmarked } : q))
    );
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!reportTargetId) return;
    const res = await fetch("/api/questions/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: reportTargetId, reason: reportReason, details: reportDetails }),
    });
    const data = await res.json();
    setReportNotice(data.message || "Report submitted.");
    if (data.hiddenForReview) {
      setQuestions((prev) => prev.filter((q) => q.id !== reportTargetId));
    }
    setReportTargetId(null);
    setReportDetails("");
  }

  const activeSubject = courseSubjects.find((s) => String(s.id) === subjectId) || null;
  const visibleTopics = activeSubject
    ? activeSubject.topics
    : courseSubjects.flatMap((s) => s.topics);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Structured Question Bank</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Select Course → Subject → Topic (★ = Important high-frequency topic).
        </p>
      </div>

      {/* Step 1: Course Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {(["bcom", "bsc", "cma"] as const).map((slug) => (
            <button
              key={slug}
              type="button"
              onClick={() => {
                setTrackSlug(slug);
                setSubjectId("all");
                setTopicId("all");
                setPage(1);
              }}
              className={`h-9 px-4 rounded-full text-xs font-extrabold uppercase ${
                trackSlug === slug
                  ? "bg-[#7C6CF6] text-white"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              }`}
            >
              {slug}
            </button>
          ))}
        </div>

        <div className="flex rounded-full border border-slate-200 dark:border-slate-700 p-1 bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={() => {
              setView("all");
              setPage(1);
            }}
            className={`px-3 h-8 rounded-full text-xs font-bold ${
              view === "all" ? "bg-[#7C6CF6] text-white" : ""
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => {
              setView("repeated");
              setPage(1);
            }}
            className={`px-3 h-8 rounded-full text-xs font-bold inline-flex items-center gap-1 ${
              view === "repeated" ? "bg-orange-600 text-white" : ""
            }`}
          >
            <Flame className="h-3.5 w-3.5" /> Repeated
          </button>
          <button
            type="button"
            onClick={() => {
              setView("updated");
              setPage(1);
            }}
            className={`px-3 h-8 rounded-full text-xs font-bold inline-flex items-center gap-1 ${
              view === "updated" ? "bg-emerald-600 text-white" : ""
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" /> New
          </button>
        </div>
      </div>

      {/* Step 2: Structured Subject Cards */}
      <section className="space-y-2">
        <p className="text-xs font-bold uppercase text-slate-400">
          Subjects in {trackSlug.toUpperCase()} ({courseSubjects.length})
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSubjectId("all");
              setTopicId("all");
              setPage(1);
            }}
            className={`text-left rounded-2xl p-3.5 border ${
              subjectId === "all"
                ? "bg-[#EFEAFE] border-[#7C6CF6]"
                : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800"
            }`}
          >
            <p className="font-extrabold text-sm">All Subjects</p>
            <p className="text-xs text-slate-500">{courseSubjects.length} subjects available</p>
          </button>

          {courseSubjects.map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => {
                setSubjectId(String(sub.id));
                setTopicId("all");
                setPage(1);
              }}
              className={`text-left rounded-2xl p-3.5 border ${
                subjectId === String(sub.id)
                  ? "bg-[#EFEAFE] border-[#7C6CF6]"
                  : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800"
              }`}
            >
              <p className="font-extrabold text-sm">{sub.name}</p>
              <p className="text-xs text-slate-500">
                {sub.topicCount} Topics • {sub.questionCount} Qs
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Step 3: Topics Strip with Star Marks */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold uppercase text-slate-400">
            Topics ({visibleTopics.length}) — ★ Important
          </p>
          <select
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
          >
            <option value="all">All Levels</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => {
              setTopicId("all");
              setPage(1);
            }}
            className={`h-9 px-3.5 rounded-full text-xs font-bold shrink-0 ${
              topicId === "all"
                ? "bg-[#1C1C22] text-white"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
            }`}
          >
            All Topics
          </button>
          {visibleTopics.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTopicId(String(t.id));
                setPage(1);
              }}
              className={`h-9 px-3.5 rounded-full text-xs font-bold shrink-0 inline-flex items-center gap-1.5 ${
                topicId === String(t.id)
                  ? "bg-[#7C6CF6] text-white"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              }`}
            >
              {(t.isImportant || t.isStarred) && (
                <Star className="h-3 w-3 fill-amber-400 text-amber-400 shrink-0" />
              )}
              <span>{t.name}</span>
              <span className="opacity-65">({t.questionCount})</span>
            </button>
          ))}
        </div>
      </section>

      {reportNotice && (
        <p className="rounded-2xl bg-[#EFEAFE] text-[#5B4CE0] p-3 text-xs font-bold">
          {reportNotice}
        </p>
      )}

      {/* Question Cards */}
      <div className="space-y-4">
        {questions.map((q) => {
          const isOpen = Boolean(revealed[q.id]);
          return (
            <article
              key={q.id}
              className="rounded-[24px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {q.isNewThisWeek && (
                    <span className="rounded-full bg-emerald-600 text-white px-2.5 py-0.5 font-bold">
                      New
                    </span>
                  )}
                  <span className="rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-2.5 py-0.5 font-bold">
                    {q.subjectName} › {q.topicName}
                  </span>
                  {q.highPriority && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" /> Important ({q.frequencyCount}x)
                    </span>
                  )}
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 uppercase">
                    {q.difficulty}
                  </span>
                  {q.asOfDate && <span className="text-[11px] text-slate-400">As of {q.asOfDate}</span>}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setReportTargetId(q.id)}
                    className="h-9 px-2 inline-flex items-center gap-1 rounded-full hover:bg-slate-100 text-[11px] text-slate-500"
                  >
                    <Flag className="h-3.5 w-3.5" /> Report
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleBookmark(q.id)}
                    aria-label="Bookmark question"
                    className="h-9 w-9 inline-flex items-center justify-center rounded-full hover:bg-slate-100"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        q.isBookmarked ? "fill-amber-400 text-amber-400" : "text-slate-400"
                      }`}
                    />
                  </button>
                </div>
              </div>

              <p className="font-bold text-base mb-3">{q.text}</p>

              <ul className="space-y-2 mb-3">
                {q.options.map((opt, idx) => {
                  const highlight = isOpen && idx === q.correctIndex;
                  return (
                    <li
                      key={idx}
                      className={`rounded-2xl border px-3.5 py-2.5 text-sm ${
                        highlight
                          ? "border-green-500 bg-[#E5F4EC] dark:bg-green-950/40 font-semibold"
                          : "border-slate-200 dark:border-slate-800"
                      }`}
                    >
                      <span className="font-bold mr-2">{String.fromCharCode(65 + idx)}.</span>
                      {opt}
                    </li>
                  );
                })}
              </ul>

              <button
                type="button"
                onClick={() => setRevealed((prev) => ({ ...prev, [q.id]: !isOpen }))}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-3.5 text-xs font-bold"
              >
                <Eye className="h-3.5 w-3.5" />
                {isOpen ? "Hide Answer" : "Show Answer & Topper Tip"}
              </button>

              {isOpen && (
                <div className="mt-3 rounded-2xl bg-[#F6F6FA] dark:bg-slate-950/60 p-4 text-sm space-y-2">
                  <p>
                    <strong>Explanation:</strong> {q.explanation}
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

      {/* Report Modal */}
      {reportTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={submitReport}
            className="w-full max-w-sm rounded-[26px] bg-white dark:bg-slate-900 p-5 space-y-3 shadow-xl"
          >
            <h2 className="font-bold text-base">Report Question #{reportTargetId}</h2>
            <p className="text-xs text-slate-500">
              Questions with 3+ reports are hidden immediately for review.
            </p>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value as typeof reportReason)}
              className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="wrong_answer">Wrong answer / calculation</option>
              <option value="outdated_rule">Outdated law / tax rate</option>
              <option value="typo">Typo or formatting issue</option>
              <option value="unclear">Unclear question</option>
            </select>
            <textarea
              rows={2}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Optional note..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-2.5 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReportTargetId(null)}
                className="flex-1 h-10 rounded-full border border-slate-200 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 h-10 rounded-full bg-rose-600 text-white text-xs font-bold"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="h-10 px-4 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold disabled:opacity-40"
        >
          Previous
        </button>
        <span className="text-xs text-slate-500">Page {page}</span>
        <button
          type="button"
          disabled={!hasMore}
          onClick={() => setPage((p) => p + 1)}
          className="h-10 px-4 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export default function QuestionsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading structured question bank...</div>}>
      <QuestionBankInner />
    </Suspense>
  );
}
