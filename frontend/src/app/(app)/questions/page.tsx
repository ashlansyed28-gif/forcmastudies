"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Star,
  Flame,
  Eye,
  Flag,
  Sparkles,
  ExternalLink,
  RefreshCw,
  Bookmark,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useCourse } from "@/components/providers/CourseProvider";
import {
  CMA_SYLLABUS_2022,
  getCmaPapersByStage,
  type CmaStage,
} from "@/lib/cma-syllabus-2022";
import { runOneTimeClientProgressMigration } from "@/lib/client-progress-migration";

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
  const { trackSlug: activeCourseSlug } = useCourse();
  const initialTrack = params.get("track") || "";
  const initialSubject = params.get("subjectId") || "all";
  const initialTopic = params.get("topicId") || "all";
  const initialStageParam = params.get("stage");
  const initialStage: "all" | CmaStage =
    initialStageParam === "foundation" ||
    initialStageParam === "intermediate" ||
    initialStageParam === "final"
      ? initialStageParam
      : "all";
  const initialPaperCode = params.get("paperCode") || "all";
  const initialChapter = params.get("chapter") || "all";
  const initialView = params.get("view");
  const rawInitialCount = Number(params.get("requestedCount") || 25);
  const initialCount = [15, 25, 50, 100].includes(rawInitialCount) ? rawInitialCount : 25;

  const [trackSlug, setTrackSlug] = useState(initialTrack || activeCourseSlug || "bcom");
  const [courseSubjects, setCourseSubjects] = useState<CourseSubject[]>([]);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [subjectId, setSubjectId] = useState(initialSubject);
  const [topicId, setTopicId] = useState(initialTopic);
  const [stage, setStage] = useState<"all" | CmaStage>(initialStage);
  const [paperCode, setPaperCode] = useState(initialPaperCode);
  const [chapter, setChapter] = useState(initialChapter);
  const [difficulty, setDifficulty] = useState("all");
  const [requestedCount, setRequestedCount] = useState<number>(initialCount);
  const [view, setView] = useState<"no_repeat" | "revise_mistakes" | "all" | "repeated" | "updated">(
    initialView === "updated"
      ? "updated"
      : initialView === "repeated"
        ? "repeated"
        : initialView === "revise_mistakes"
          ? "revise_mistakes"
          : "no_repeat"
  );
  const [seed, setSeed] = useState(() => String(Date.now()));
  const [progressCounts, setProgressCounts] = useState<{
    newCount: number;
    revisionCount: number;
    totalUniquePool: number;
  }>({ newCount: 0, revisionCount: 0, totalUniquePool: 0 });
  const [sessionSummary, setSessionSummary] = useState<{
    requestedCount: number;
    actualCount: number;
    shortfallReason: string | null;
    summaryLabel: string;
  } | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    runOneTimeClientProgressMigration();
  }, []);
  const [resetting, setResetting] = useState(false);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [chosenOpt, setChosenOpt] = useState<Record<number, number | null>>({});
  const [reportTargetId, setReportTargetId] = useState<number | null>(null);
  const [reportReason, setReportReason] = useState<"wrong_answer" | "outdated_rule" | "typo" | "unclear">("wrong_answer");
  const [reportDetails, setReportDetails] = useState("");
  const [reportNotice, setReportNotice] = useState<string | null>(null);
  const [syncingLive, setSyncingLive] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    if (!initialTrack && activeCourseSlug) {
      setTrackSlug(activeCourseSlug);
    }
  }, [activeCourseSlug, initialTrack]);

  useEffect(() => {
    fetch(`/api/courses?track=${encodeURIComponent(trackSlug)}`)
      .then((r) => r.json())
      .then((d) => {
        setCourseSubjects(d.subjects || []);
      });
  }, [trackSlug]);

  const loadQuestions = useCallback(async () => {
    const q = new URLSearchParams({
      track: trackSlug,
      subjectId,
      topicId,
      difficulty,
      view,
      page: String(page),
      requestedCount: String(requestedCount),
      seed,
    });
    if (trackSlug === "cma" && stage !== "all") q.set("stage", stage);
    if (trackSlug === "cma" && paperCode !== "all") q.set("paperCode", paperCode);
    if (trackSlug === "cma" && chapter !== "all") q.set("chapter", chapter);

    const r = await fetch(`/api/questions?${q.toString()}`);
    if (!r.ok) return;
    const d = await r.json();
    setQuestions(d.questions || []);
    setHasMore(Boolean(d.hasMore));
    if (d.progress) {
      setProgressCounts(d.progress);
    }
    setSessionSummary(d.sessionSummary ?? null);
    if (d.cycleResetTriggered) {
      setSyncNotice("Completed full question cycle! Correctly answered items reset; mistakes remain prioritized.");
      setTimeout(() => setSyncNotice(null), 4000);
    }
  }, [trackSlug, subjectId, topicId, stage, paperCode, chapter, difficulty, view, page, requestedCount, seed]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  async function recordAttemptOutcome(questionId: number, isCorrect: boolean) {
    const mode = trackSlug === "cma" && chapter !== "all" ? "chapter" : "bank";
    await fetch("/api/question-progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, outcomes: [{ questionId, isCorrect }] }),
    }).catch(() => {});
  }

  async function handleResetProgress() {
    setResetting(true);
    try {
      await fetch("/api/question-progress?mode=bank", { method: "DELETE" });
      await fetch("/api/question-progress?mode=chapter", { method: "DELETE" });
      setConfirmResetOpen(false);
      setChosenOpt({});
      setRevealed({});
      setSeed(String(Date.now()));
      setSyncNotice("Question Bank progress reset. All questions are marked New!");
      setTimeout(() => setSyncNotice(null), 3500);
    } finally {
      setResetting(false);
    }
  }

  async function syncRealTimeQuestions() {
    setSyncingLive(true);
    setSyncNotice(null);
    try {
      const res = await fetch("/api/questions/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ track: trackSlug, subjectId }),
      });
      const json = await res.json();
      setSyncNotice(json.message || json.error || "Synced live updates.");
      if (res.ok && json.questionsAdded > 0) {
        setView("updated");
        setPage(1);
      }
      await loadQuestions();
    } catch {
      setSyncNotice("Network error while syncing real-time data.");
    } finally {
      setSyncingLive(false);
    }
  }

  async function toggleBookmark(questionId: number) {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId }),
    });
    const data = await res.json();
    if (res.ok) {
      setQuestions((prev) =>
        prev.map((q) => (q.id === questionId ? { ...q, isBookmarked: data.bookmarked } : q))
      );
      setSyncNotice(
        data.bookmarked
          ? "Saved! Practice & attempt again anytime in Saved Tab."
          : "Removed from Saved."
      );
      setTimeout(() => setSyncNotice(null), 2400);
    }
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

  const stagePapers = getCmaPapersByStage(stage);
  const selectedPaperObj =
    paperCode !== "all"
      ? CMA_SYLLABUS_2022.find((p) => p.paperCode === paperCode) ?? null
      : null;

  const activeSubject = courseSubjects.find((s) => String(s.id) === subjectId) || null;
  const stageSubjectNames =
    trackSlug === "cma" && stage !== "all"
      ? new Set(stagePapers.map((p) => p.subjectName))
      : null;
  const visibleSubjects = stageSubjectNames
    ? courseSubjects.filter((s) => stageSubjectNames.has(s.name))
    : courseSubjects;
  const paperSubject =
    trackSlug === "cma" && selectedPaperObj
      ? courseSubjects.find((s) => s.name === selectedPaperObj.subjectName) || null
      : null;

  const topicSourceSubjects = activeSubject
    ? [activeSubject]
    : paperSubject
      ? [paperSubject]
      : visibleSubjects;

  const visibleTopics = topicSourceSubjects.flatMap((s) =>
    s.topics.map((t) => ({ ...t, subjectId: s.id }))
  );

  return (
    <div className="max-w-md md:max-w-4xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Structured Question Bank</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            No-Repeat mode shows unseen questions first + ~25% mistake revision.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={syncingLive}
            onClick={syncRealTimeQuestions}
            className="min-h-[44px] px-4 rounded-full bg-[#1C1C22] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 shadow-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingLive ? "animate-spin" : ""}`} />
            {syncingLive ? "Researching Live Web..." : "Sync Live Questions"}
          </button>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="min-h-[44px] px-3.5 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Trash2 className="h-3.5 w-3.5 text-rose-500" /> Reset progress
          </button>
        </div>
      </div>

      {/* View Filter Switcher & New / Revision Counter */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-3.5 py-1.5 text-xs font-extrabold uppercase">
            Course: {trackSlug}
          </span>
          <span className="rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-extrabold">
            {progressCounts.newCount} new / {progressCounts.revisionCount} revision
          </span>
          {sessionSummary && (
            <span className="rounded-full bg-[#EFEAFE]/70 dark:bg-violet-950/50 text-[#5B4CE0] dark:text-violet-200 px-3 py-1.5 text-xs font-bold">
              Showing {sessionSummary.summaryLabel}
            </span>
          )}
        </div>

        <div className="flex flex-wrap rounded-2xl sm:rounded-full border border-slate-200 dark:border-slate-700 p-1 bg-white dark:bg-slate-900 gap-1">
          {[
            { id: "no_repeat" as const, label: "Smart No-Repeat" },
            { id: "revise_mistakes" as const, label: `Revise Mistakes (${progressCounts.revisionCount})` },
            { id: "all" as const, label: "All" },
            { id: "repeated" as const, label: "Repeated" },
            { id: "updated" as const, label: "Live New" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setView(tab.id);
                setPage(1);
                setSeed(String(Date.now()));
              }}
              className={`px-3 min-h-[44px] sm:min-h-0 sm:h-9 rounded-full text-xs font-bold ${
                view === tab.id ? "bg-[#7C6CF6] text-white" : ""
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {trackSlug === "cma" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            value={stage}
            onChange={(e) => {
              setStage(e.target.value as typeof stage);
              setPaperCode("all");
              setChapter("all");
              setSubjectId("all");
              setTopicId("all");
              setPage(1);
            }}
            aria-label="Filter Bank by CMA Stage"
            className="min-h-[44px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
          >
            <option value="all">All Stages (Syllabus 2022)</option>
            <option value="foundation">Stage 1: Foundation</option>
            <option value="intermediate">Stage 2: Intermediate</option>
            <option value="final">Stage 3: Final</option>
          </select>

          <select
            value={paperCode}
            onChange={(e) => {
              setPaperCode(e.target.value);
              setChapter("all");
              setSubjectId("all");
              setTopicId("all");
              setPage(1);
            }}
            aria-label="Filter Bank by CMA Paper"
            className="min-h-[44px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
          >
            <option value="all">All Papers ({stagePapers.length})</option>
            {stagePapers.map((p) => (
              <option key={p.paperCode} value={p.paperCode}>
                {p.paperCode}: {p.name}
              </option>
            ))}
          </select>

          <select
            value={chapter}
            onChange={(e) => {
              setChapter(e.target.value);
              setTopicId("all");
              setPage(1);
            }}
            aria-label="Filter Bank by CMA Chapter"
            className="min-h-[44px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
          >
            <option value="all">All Chapters</option>
            {(selectedPaperObj?.chapters || []).map((c) => (
              <option key={c.slug} value={c.name}>
                {c.name} ({c.weightagePct}%)
              </option>
            ))}
          </select>
        </div>
      )}

      {sessionSummary?.shortfallReason && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-4 py-2.5 text-xs font-bold text-amber-800 dark:text-amber-200">
          {sessionSummary.shortfallReason}
        </div>
      )}

      {syncNotice && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs font-bold text-emerald-800 dark:text-emerald-200">
          {syncNotice}
        </div>
      )}

      {/* Structured Subject Cards */}
      <section className="space-y-2">
        <p className="text-xs font-bold uppercase text-slate-400">
          Subjects in {trackSlug.toUpperCase()} ({visibleSubjects.length})
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSubjectId("all");
              setTopicId("all");
              setStage("all");
              setPaperCode("all");
              setChapter("all");
              setPage(1);
            }}
            className={`text-left rounded-2xl p-3.5 border ${
              subjectId === "all" && paperCode === "all" && stage === "all"
                ? "bg-[#EFEAFE] border-[#7C6CF6] dark:bg-violet-950/40"
                : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800"
            }`}
          >
            <p className="font-extrabold text-sm">All Subjects</p>
            <p className="text-xs text-slate-500">{courseSubjects.length} subjects available</p>
          </button>

          {visibleSubjects.map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => {
                setSubjectId(String(sub.id));
                setTopicId("all");
                setStage("all");
                setPaperCode("all");
                setChapter("all");
                setPage(1);
              }}
              className={`text-left rounded-2xl p-3.5 border ${
                subjectId === String(sub.id)
                  ? "bg-[#EFEAFE] border-[#7C6CF6] dark:bg-violet-950/40"
                  : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800"
              }`}
            >
              <p className="font-extrabold text-sm truncate">{sub.name}</p>
              <p className="text-xs text-slate-500">
                {sub.topicCount} Topics • {sub.questionCount} Qs
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Topics Strip with Star Marks */}
      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase text-slate-400 truncate">
            Topics ({visibleTopics.length}) — ★ Important
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={requestedCount}
              onChange={(e) => {
                setRequestedCount(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Questions per batch"
              className="h-8 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold shrink-0"
            >
              {[15, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n} Qs
                </option>
              ))}
            </select>
            <select
              value={difficulty}
              onChange={(e) => {
                setDifficulty(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold shrink-0"
            >
              <option value="all">All Levels</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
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
                setSubjectId(String(t.subjectId));
                setChapter("all");
                setStage("all");
                setPaperCode("all");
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
        {questions.length === 0 ? (
          <div className="rounded-[24px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-2">
            <p className="text-sm text-slate-500">
              No questions matched this filter yet.
            </p>
            <button
              type="button"
              onClick={syncRealTimeQuestions}
              className="h-9 px-4 rounded-full bg-[#7C6CF6] text-white text-xs font-bold"
            >
              Sync Real-Time Questions Now
            </button>
          </div>
        ) : (
          questions.map((q) => {
            const chosen = chosenOpt[q.id];
            const attempted = chosen !== undefined && chosen !== null;
            const isOpen = Boolean(revealed[q.id]) || attempted;
            const isCorrect = attempted && chosen === q.correctIndex;

            return (
              <article
                key={q.id}
                className="rounded-[24px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {q.isNewThisWeek && (
                      <span className="rounded-full bg-emerald-600 text-white px-2.5 py-0.5 font-bold">
                        Live New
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
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 uppercase font-bold">
                      {q.difficulty}
                    </span>
                    {q.asOfDate && <span className="text-[11px] text-slate-400">As of {q.asOfDate}</span>}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setReportTargetId(q.id)}
                      className="h-8 px-2.5 inline-flex items-center gap-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] text-slate-500"
                    >
                      <Flag className="h-3.5 w-3.5" /> Report
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(q.id)}
                      aria-label="Save question"
                      className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-bold border ${
                        q.isBookmarked
                          ? "bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200"
                          : "border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      <Bookmark
                        className={`h-3.5 w-3.5 ${
                          q.isBookmarked ? "fill-amber-400 text-amber-500" : "text-slate-400"
                        }`}
                      />
                      {q.isBookmarked ? "Saved" : "Save"}
                    </button>
                  </div>
                </div>

                <p className="font-bold text-sm sm:text-base leading-snug">{q.text}</p>

                <div className="space-y-2">
                  {q.options.map((opt, idx) => {
                    const highlightCorrect = isOpen && idx === q.correctIndex;
                    const highlightWrong = attempted && idx === chosen && idx !== q.correctIndex;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={attempted}
                        onClick={() => {
                          setChosenOpt((prev) => ({ ...prev, [q.id]: idx }));
                          recordAttemptOutcome(q.id, idx === q.correctIndex);
                        }}
                        className={`w-full min-h-[44px] text-left rounded-2xl border-2 px-3.5 py-2.5 text-xs sm:text-sm transition ${
                          highlightCorrect
                            ? "border-emerald-500 bg-[#E5F4EC] dark:bg-green-950/40 font-semibold"
                            : highlightWrong
                              ? "border-rose-500 bg-rose-50 dark:bg-rose-950/40"
                              : "border-slate-200 dark:border-slate-800 hover:border-[#7C6CF6]"
                        }`}
                      >
                        <span className="font-bold mr-2">{String.fromCharCode(65 + idx)}.</span>
                        {opt}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (attempted) {
                        setChosenOpt((p) => ({ ...p, [q.id]: null }));
                        setRevealed((prev) => ({ ...prev, [q.id]: false }));
                      } else {
                        setRevealed((prev) => ({ ...prev, [q.id]: !isOpen }));
                      }
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-3.5 text-xs font-bold"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {attempted ? "Attempt Again" : isOpen ? "Hide Solution" : "Show Answer & Solution"}
                  </button>
                </div>

                {isOpen && (
                  <div className="rounded-2xl bg-[#F6F6FA] dark:bg-slate-950/60 p-4 text-xs sm:text-sm space-y-2">
                    {attempted && (
                      <p className={`font-extrabold flex items-center gap-1.5 ${isCorrect ? "text-emerald-700" : "text-rose-600"}`}>
                        {isCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                        {isCorrect
                          ? "Correct!"
                          : `Correct Answer: ${String.fromCharCode(65 + q.correctIndex)}. ${q.options[q.correctIndex]}`}
                      </p>
                    )}
                    <p>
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
          })
        )}
      </div>

      {/* Report Modal */}
      {reportTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <form
            onSubmit={submitReport}
            className="w-full max-w-sm max-h-[88dvh] overflow-y-auto scroll-touch rounded-[26px] bg-white dark:bg-slate-900 p-5 space-y-3 shadow-xl"
          >
            <h2 className="font-bold text-base">Report Question #{reportTargetId}</h2>
            <p className="text-xs text-slate-500">
              Questions with 3+ reports are hidden immediately for review.
            </p>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value as typeof reportReason)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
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
                className="flex-1 min-h-[44px] rounded-full border border-slate-200 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-full bg-rose-600 text-white text-xs font-bold"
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
          disabled={view === "no_repeat" || view === "revise_mistakes" ? false : page <= 1}
          onClick={() => {
            if (view === "no_repeat" || view === "revise_mistakes") {
              setChosenOpt({});
              setRevealed({});
              setSeed(String(Date.now()));
            } else {
              setPage((p) => Math.max(1, p - 1));
            }
          }}
          className="min-h-[44px] px-4 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold disabled:opacity-40 inline-flex items-center gap-1.5"
        >
          {view === "no_repeat" || view === "revise_mistakes" ? (
            <>
              <RotateCcw className="h-3.5 w-3.5" /> Next Fresh Set
            </>
          ) : (
            "Previous"
          )}
        </button>
        <span className="text-xs text-slate-500">
          {view === "no_repeat" || view === "revise_mistakes"
            ? `${progressCounts.newCount} new • ${progressCounts.revisionCount} to revise`
            : `Page ${page}`}
        </span>
        <button
          type="button"
          disabled={!hasMore && view !== "no_repeat" && view !== "revise_mistakes"}
          onClick={() => {
            if (view === "no_repeat" || view === "revise_mistakes") {
              setChosenOpt({});
              setRevealed({});
              setSeed(String(Date.now()));
            } else {
              setPage((p) => p + 1);
            }
          }}
          className="min-h-[44px] px-4 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold disabled:opacity-40"
        >
          {view === "no_repeat" || view === "revise_mistakes" ? "Deal Next 15" : "Next"}
        </button>
      </div>

      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
          <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto scroll-touch rounded-[26px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl">
            <h2 className="text-base font-extrabold">Reset Question Bank Progress?</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              This clears your seen and mistake tracking for Question Bank &amp; Chapter practice so every question starts fresh.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="flex-1 min-h-[44px] rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={handleResetProgress}
                className="flex-1 min-h-[44px] rounded-full bg-rose-600 text-white text-xs font-extrabold"
              >
                {resetting ? "Resetting..." : "Confirm Reset"}
              </button>
            </div>
          </div>
        </div>
      )}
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
