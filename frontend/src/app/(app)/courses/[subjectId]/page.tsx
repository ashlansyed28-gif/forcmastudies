"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Star,
  ClipboardCheck,
  BookOpen,
  Sparkles,
  Search,
  ExternalLink,
  RefreshCw,
  Flag,
  Eye,
} from "lucide-react";
import { QuizGameArena } from "@/components/games/QuizGameArena";
import { MAX_QUIZ_QUESTIONS, buildFiveQuestionDeck } from "@/lib/games/quiz-bank";
import { useCourse } from "@/components/providers/CourseProvider";

interface TopicRow {
  id: number;
  name: string;
  isImportant: boolean;
  importanceScore: number;
  frequencyScore: number;
  sourceUrlsJson: string[];
  lastUpdatedAt: string;
  isStarred: boolean;
  accuracy: number | null;
}

interface QuestionRow {
  id: number;
  topicId: number;
  topicName: string;
  text: string;
  questionType: string;
  options: string[];
  correctIndex: number;
  modelAnswer: string | null;
  explanation: string;
  difficulty: string;
  yearTag: string;
  frequencyCount: number;
  isAiGenerated: boolean;
  verified: boolean;
  topperTip: string | null;
  sourceUrl: string | null;
  sourceName: string | null;
  asOfDate: string | null;
  isBookmarked: boolean;
}

interface SubjectDetailResponse {
  isAdmin: boolean;
  track: { slug: string; name: string };
  subject: {
    id: number;
    name: string;
    semester: number;
    description: string;
    syllabusSummary: string;
    refreshCadence: string;
    lastResearchedAt: string | null;
  };
  topics: TopicRow[];
  questions: QuestionRow[];
  updates: Array<{
    id: number;
    title: string;
    summary: string;
    sourceUrl: string;
    sourceName: string;
    asOfDate: string;
    effectiveDate: string | null;
  }>;
}

export default function SubjectDetailPage({
  params,
}: {
  params: Promise<{ subjectId: string }>;
}) {
  const { subjectId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const trackParam = searchParams.get("track") || "";
  const { openQuickTask } = useCourse();

  const [tab, setTab] = useState<"topics" | "questions" | "tests" | "updates" | "games">("topics");
  const [data, setData] = useState<SubjectDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshStatus, setRefreshStatus] = useState<string | null>(null);

  // Filters for Most Repeated Questions tab
  const [searchQ, setSearchQ] = useState("");
  const [filterTopic, setFilterTopic] = useState("all");
  const [filterDifficulty, setFilterDifficulty] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [filterYear, setFilterYear] = useState("all");
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [startingTestKey, setStartingTestKey] = useState<string | null>(null);

  async function loadSubject() {
    setLoading(true);
    const q = new URLSearchParams();
    if (searchQ.trim()) q.set("q", searchQ.trim());
    if (filterTopic !== "all") q.set("topicId", filterTopic);
    if (filterDifficulty !== "all") q.set("difficulty", filterDifficulty);
    if (filterType !== "all") q.set("type", filterType);
    if (filterYear !== "all") q.set("year", filterYear);

    const res = await fetch(`/api/courses/${subjectId}?${q.toString()}`);
    if (res.ok) {
      setData(await res.json());
    }
    setLoading(false);
  }

  useEffect(() => {
    loadSubject();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjectId, filterTopic, filterDifficulty, filterType, filterYear]);

  async function handleRefreshNow() {
    setRefreshing(true);
    setRefreshStatus(null);
    try {
      const endpoint = data?.isAdmin ? "/api/admin/research" : "/api/questions/refresh";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subjectId: Number(subjectId) }),
      });
      const json = await res.json();
      if (!res.ok) {
        setRefreshStatus(json.error || "Refresh failed");
      } else {
        setRefreshStatus(
          json.message ||
            `Researched via ${json.result?.searchProvider}: ${json.result?.topicsUpdated} topics ranked, ${json.result?.questionsPublished} verified Qs published.`
        );
        await loadSubject();
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function toggleTopicStar(topicId: number) {
    const res = await fetch("/api/courses/star", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topicId }),
    });
    const json = await res.json();
    if (res.ok && data) {
      setData({
        ...data,
        topics: data.topics.map((t) =>
          t.id === topicId ? { ...t, isStarred: Boolean(json.starred) } : t
        ),
      });
    }
  }

  async function toggleBookmark(questionId: number) {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId }),
    });
    const json = await res.json();
    if (res.ok && data) {
      setData({
        ...data,
        questions: data.questions.map((q) =>
          q.id === questionId ? { ...q, isBookmarked: Boolean(json.bookmarked) } : q
        ),
      });
    }
  }

  async function reportQuestion(questionId: number) {
    const res = await fetch("/api/questions/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, reason: "wrong_answer" }),
    });
    const json = await res.json();
    setRefreshStatus(json.message || "Reported.");
    if (json.hiddenForReview && data) {
      setData({
        ...data,
        questions: data.questions.filter((q) => q.id !== questionId),
      });
    }
  }

  async function startMockTest(key: string, topicId?: number, title?: string) {
    if (!data) return;
    setStartingTestKey(key);
    try {
      const res = await fetch("/api/tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackSlug: data.track.slug,
          subjectId: data.subject.id,
          topicId,
          questionCount: 25,
          durationMinutes: 30,
          title: title || `${data.subject.name} Timed Mock Test`,
        }),
      });
      const json = await res.json();
      if (res.ok && json.attemptId) {
        router.push(`/tests/${json.attemptId}`);
      }
    } finally {
      setStartingTestKey(null);
    }
  }

  if (loading && !data) {
    return (
      <div className="max-w-md md:max-w-4xl mx-auto space-y-4 animate-pulse">
        <div className="h-12 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-32 rounded-[26px] bg-slate-200 dark:bg-slate-800" />
        <div className="h-48 rounded-[26px] bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-8 text-center">
        <p className="font-bold">Subject not found.</p>
        <Link href="/courses" className="text-sm font-bold text-[#7C6CF6] underline">
          Back to Courses
        </Link>
      </div>
    );
  }

  const lastUpdatedText = data.subject.lastResearchedAt
    ? new Date(data.subject.lastResearchedAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Today";

  return (
    <div className="max-w-md md:max-w-4xl mx-auto space-y-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <Link
          href={`/courses?track=${trackParam || data.track.slug}`}
          aria-label="Back to Courses"
          className="h-10 w-10 rounded-full bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 inline-flex items-center justify-center shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-base sm:text-lg font-extrabold truncate px-2">{data.subject.name}</h1>
        <button
          type="button"
          onClick={() => setTab("updates")}
          aria-label="Latest Updates"
          className="h-10 w-10 rounded-full bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 inline-flex items-center justify-center shadow-xs"
        >
          <Bell className="h-4 w-4" />
        </button>
      </div>

      {/* Subject Hero Summary + Last Updated + Admin Refresh */}
      <section className="rounded-[26px] bg-[#EFEAFE] dark:bg-violet-950/40 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-white/85 dark:bg-slate-900 px-3 py-1 text-xs font-bold text-[#5B4CE0]">
            {data.track.name} • Last updated: {lastUpdatedText}
          </span>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-white/80 dark:bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold capitalize">
              {data.subject.refreshCadence} refresh
            </span>
            <button
              type="button"
              disabled={refreshing}
              onClick={handleRefreshNow}
              className="h-8 px-3 rounded-full bg-[#1C1C22] text-white text-xs font-bold inline-flex items-center gap-1"
            >
              <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
              {refreshing ? "Syncing..." : "Sync Live Data"}
            </button>
          </div>
        </div>
        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
          {data.subject.syllabusSummary || data.subject.description}
        </p>
      </section>

      {refreshStatus && (
        <p className="rounded-2xl bg-white dark:bg-slate-900 border border-violet-200 p-3 text-xs font-bold text-[#5B4CE0]">
          {refreshStatus}
        </p>
      )}

      {/* 5 Required Subject Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: "topics", label: `Important Topics (${data.topics.length})` },
          { id: "questions", label: `Most Repeated Questions (${data.questions.length})` },
          { id: "tests", label: "Mock Tests" },
          { id: "updates", label: `Latest Updates (${data.updates.length})` },
          { id: "games", label: "Games" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`h-10 px-4 rounded-full text-xs font-extrabold shrink-0 transition-colors ${
              tab === t.id
                ? "bg-[#7C6CF6] text-white shadow-xs"
                : "bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: IMPORTANT TOPICS */}
      {tab === "topics" && (
        <div className="space-y-3">
          {data.topics.map((topic) => (
            <article
              key={topic.id}
              className="rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[10px] font-extrabold">
                      Importance {topic.importanceScore}/10
                    </span>
                    <span className="rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-2.5 py-0.5 text-[10px] font-bold">
                      Repeat Score {topic.frequencyScore}/10
                    </span>
                    {topic.accuracy !== null && (
                      <span className="rounded-full bg-[#E5F4EC] text-emerald-700 px-2 py-0.5 text-[10px] font-bold">
                        Accuracy: {topic.accuracy}%
                      </span>
                    )}
                  </div>
                  <h2 className="font-extrabold text-sm sm:text-base">{topic.name}</h2>
                  <p className="text-[11px] text-slate-400">
                    Updated: {new Date(topic.lastUpdatedAt).toLocaleDateString("en-IN")}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleTopicStar(topic.id)}
                  aria-label="Star important topic"
                  className="h-10 w-10 rounded-full bg-[#F6F6FA] dark:bg-slate-800 inline-flex items-center justify-center shrink-0"
                >
                  <Star
                    className={`h-5 w-5 ${
                      topic.isStarred || topic.isImportant
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-400"
                    }`}
                  />
                </button>
              </div>

              {topic.sourceUrlsJson?.length > 0 && (
                <div className="flex flex-wrap gap-2 text-[11px]">
                  {topic.sourceUrlsJson.map((u) => (
                    <a
                      key={u}
                      href={u}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 underline"
                    >
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setFilterTopic(String(topic.id));
                    setTab("questions");
                  }}
                  className="h-9 px-3.5 rounded-full bg-[#EFEAFE] text-[#5B4CE0] text-xs font-bold inline-flex items-center gap-1"
                >
                  <BookOpen className="h-3.5 w-3.5" /> View Questions
                </button>
                <button
                  type="button"
                  disabled={startingTestKey === `top-${topic.id}`}
                  onClick={() => startMockTest(`top-${topic.id}`, topic.id, `${topic.name} Test`)}
                  className="h-9 px-3.5 rounded-full bg-[#7C6CF6] text-white text-xs font-bold inline-flex items-center gap-1"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {startingTestKey === `top-${topic.id}` ? "Starting..." : "Topic Mock Test"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openQuickTask({
                      title: `Revise ${data.subject.name}: ${topic.name}`,
                      subjectId: data.subject.id,
                      topicId: topic.id,
                      sourceType: "weak_topic",
                    })
                  }
                  className="h-9 px-3.5 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1"
                >
                  + Add to my tasks
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* TAB 2: MOST REPEATED QUESTIONS (Search + Difficulty/Topic/Type/Year filters) */}
      {tab === "questions" && (
        <div className="space-y-4">
          <div className="rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadSubject();
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="search"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Search questions in this subject..."
                  className="w-full h-10 rounded-full border border-slate-200 dark:border-slate-700 bg-[#F6F6FA] dark:bg-slate-800 pl-10 pr-3 text-xs sm:text-sm"
                />
              </div>
              <button
                type="submit"
                className="h-10 px-4 rounded-full bg-[#7C6CF6] text-white text-xs font-bold"
              >
                Search
              </button>
            </form>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <select
                value={filterTopic}
                onChange={(e) => setFilterTopic(e.target.value)}
                className="h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
              >
                <option value="all">All Topics</option>
                {data.topics.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.name}
                  </option>
                ))}
              </select>
              <select
                value={filterDifficulty}
                onChange={(e) => setFilterDifficulty(e.target.value)}
                className="h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
              >
                <option value="all">Any Difficulty</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
              >
                <option value="all">All Types</option>
                <option value="mcq">MCQ</option>
                <option value="numerical">Numerical</option>
                <option value="short">Short</option>
                <option value="long">Long</option>
              </select>
              <select
                value={filterYear}
                onChange={(e) => setFilterYear(e.target.value)}
                className="h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
              >
                <option value="all">All Years</option>
                <option value="2026">2026</option>
                <option value="2025">2025</option>
                <option value="2024">2024</option>
              </select>
            </div>
          </div>

          {data.questions.length === 0 ? (
            <div className="rounded-[24px] bg-white dark:bg-slate-900 p-6 text-center text-sm text-slate-500">
              No questions matched these filters.
            </div>
          ) : (
            data.questions.map((q) => {
              const isOpen = Boolean(revealed[q.id]);
              return (
                <article
                  key={q.id}
                  className="rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-2.5 py-0.5 font-bold">
                        {q.topicName}
                      </span>
                      <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 uppercase font-bold">
                        {q.questionType}
                      </span>
                      <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 font-bold">
                        Repeated {q.frequencyCount}x
                      </span>
                      {q.isAiGenerated && (
                        <span className="rounded-full bg-[#E5F4EC] text-emerald-800 px-2 py-0.5 font-bold">
                          AI Original {q.verified ? "• Verified ✓" : ""}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => reportQuestion(q.id)}
                        className="h-8 px-2 rounded-full text-[11px] text-slate-500 hover:bg-slate-100 inline-flex items-center gap-1"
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
                            : "border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            q.isBookmarked ? "fill-amber-400 text-amber-400" : "text-slate-400"
                          }`}
                        />
                        {q.isBookmarked ? "Saved" : "Save"}
                      </button>
                    </div>
                  </div>

                  <p className="font-bold text-sm sm:text-base">{q.text}</p>

                  {q.questionType === "mcq" || q.questionType === "numerical" ? (
                    <ul className="space-y-1.5">
                      {q.options.map((opt, idx) => (
                        <li
                          key={idx}
                          className={`rounded-xl border px-3 py-2 text-xs sm:text-sm ${
                            isOpen && idx === q.correctIndex
                              ? "border-green-500 bg-[#E5F4EC] font-semibold"
                              : "border-slate-200 dark:border-slate-800"
                          }`}
                        >
                          <strong>{String.fromCharCode(65 + idx)}.</strong> {opt}
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => setRevealed((p) => ({ ...p, [q.id]: !isOpen }))}
                    className="h-9 px-3.5 rounded-full bg-[#EFEAFE] text-[#5B4CE0] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {isOpen ? "Hide Solution" : "Show Answer & Source"}
                  </button>

                  {isOpen && (
                    <div className="rounded-2xl bg-[#F6F6FA] dark:bg-slate-950/60 p-3.5 text-xs sm:text-sm space-y-1.5">
                      {q.modelAnswer && (
                        <p>
                          <strong>Model Answer:</strong> {q.modelAnswer}
                        </p>
                      )}
                      <p>
                        <strong>Explanation:</strong> {q.explanation}
                      </p>
                      {q.topperTip && (
                        <p className="text-[#5B4CE0] font-semibold">💡 Topper Tip: {q.topperTip}</p>
                      )}
                      {q.sourceUrl && (
                        <a
                          href={q.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 underline text-xs"
                        >
                          Source: {q.sourceName || q.sourceUrl} <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: MOCK TESTS */}
      {tab === "tests" && (
        <div className="space-y-4">
          <div className="rounded-[26px] bg-[#E5F4EC] dark:bg-emerald-950/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-extrabold text-base">Full {data.subject.name} Mock Test</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Server-synced countdown timer, bookmarking, and automatic wrong-answer reattempt queue.
              </p>
            </div>
            <button
              type="button"
              disabled={startingTestKey === "full"}
              onClick={() => startMockTest("full")}
              className="h-11 px-5 rounded-full bg-[#7C6CF6] text-white text-xs font-bold inline-flex items-center gap-2 shrink-0"
            >
              <ClipboardCheck className="h-4 w-4" />
              {startingTestKey === "full" ? "Starting..." : "Start Timed Mock"}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {data.topics.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{t.name}</p>
                  <p className="text-[11px] text-slate-500">Up to 25 Qs • 30 Min Drill</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      openQuickTask({
                        title: `Mock Test Drill: ${t.name}`,
                        subjectId: data.subject.id,
                        topicId: t.id,
                        sourceType: "test",
                      })
                    }
                    className="h-9 px-2.5 rounded-full border border-slate-200 dark:border-slate-700 text-[11px] font-bold"
                  >
                    + Task
                  </button>
                  <button
                    type="button"
                    disabled={startingTestKey === `m-${t.id}`}
                    onClick={() => startMockTest(`m-${t.id}`, t.id, `${t.name} Drill`)}
                    className="h-9 px-3.5 rounded-full bg-[#1C1C22] text-white text-xs font-bold"
                  >
                    {startingTestKey === `m-${t.id}` ? "..." : "Start"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: LATEST UPDATES */}
      {tab === "updates" && (
        <div className="space-y-3">
          {refreshing && (
            <div className="h-24 rounded-2xl bg-slate-200 animate-pulse" />
          )}
          {data.updates.length === 0 ? (
            <p className="text-sm text-slate-500">No recent updates logged for this subject yet.</p>
          ) : (
            data.updates.map((u) => (
              <article
                key={u.id}
                className="rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="rounded-full bg-[#FCEBF1] text-rose-700 px-2.5 py-0.5 font-bold">
                    As of {u.asOfDate}
                  </span>
                  {u.effectiveDate && (
                    <span className="text-slate-500 font-semibold">Effective: {u.effectiveDate}</span>
                  )}
                </div>
                <h2 className="font-extrabold text-sm">{u.title}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">{u.summary}</p>
                <a
                  href={u.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-blue-600 underline"
                >
                  Source: {u.sourceName} <ExternalLink className="h-3 w-3" />
                </a>
              </article>
            ))
          )}
        </div>
      )}

      {/* TAB 5: SUBJECT GAMES (Max 5 Questions Purple-Orange Quiz UI) */}
      {tab === "games" && (
        <div className="pt-1">
          {data.questions.length === 0 ? (
            <div className="rounded-[26px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 text-center space-y-2">
              <p className="font-bold text-sm">No questions loaded yet for {data.subject.name}.</p>
              <Link href="/games" className="text-xs font-extrabold text-[#7C6CF6] underline">
                Open Quiz Arena
              </Link>
            </div>
          ) : (
            <QuizGameArena
              embeddedSubjectDeck={{
                slug: `subject-blitz-${data.subject.id}`,
                title: `${data.subject.name} Blitz`,
                questions: buildFiveQuestionDeck(
                  data.questions
                    .filter((q) => Array.isArray(q.options) && q.options.length >= 2)
                    .map((q) => ({
                      id: q.id,
                      prompt: q.text,
                      options: q.options.slice(0, 4),
                      correctIndex: q.correctIndex,
                      explanation: q.explanation,
                      hint: `Topic: ${q.topicName} (${q.difficulty})`,
                      topicName: q.topicName,
                      subjectName: data.subject.name,
                      difficulty: q.difficulty,
                      yearTag: q.yearTag,
                    }))
                ).slice(0, MAX_QUIZ_QUESTIONS),
              }}
              initialBookmarkedIds={data.questions
                .filter((q) => q.isBookmarked)
                .map((q) => q.id)}
            />
          )}
        </div>
      )}
    </div>
  );
}
