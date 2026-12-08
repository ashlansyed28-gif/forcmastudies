"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Play,
  Clock,
  CheckCircle2,
  Star,
  Sparkles,
  SlidersHorizontal,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  CMA_SYLLABUS_2022,
  getCmaPapersByStage,
  type CmaStage,
} from "@/lib/cma-syllabus-2022";
import { runOneTimeClientProgressMigration } from "@/lib/client-progress-migration";
import { useCourse } from "@/components/providers/CourseProvider";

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

interface AttemptSummary {
  id: number;
  title: string;
  status: string;
  score: number;
  totalQuestions: number;
  accuracy: number;
}

function TestsHubInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { trackSlug: activeCourseSlug } = useCourse();
  const initialTrackParam = params.get("track");
  const initialTrack: "bcom" | "bsc" | "cma" =
    initialTrackParam === "bsc" || initialTrackParam === "cma" || initialTrackParam === "bcom"
      ? initialTrackParam
      : activeCourseSlug || "bcom";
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
  const rawInitialCount = Number(params.get("questionCount") || 20);
  const initialCount = Number.isFinite(rawInitialCount) && rawInitialCount > 0 ? rawInitialCount : 20;

  const [trackSlug, setTrackSlug] = useState<"bcom" | "bsc" | "cma">(initialTrack);
  const [courseSubjects, setCourseSubjects] = useState<CourseSubject[]>([]);
  const [recentAttempts, setRecentAttempts] = useState<AttemptSummary[]>([]);
  const [subjectId, setSubjectId] = useState(initialSubject);
  const [topicId, setTopicId] = useState(initialTopic);
  const [stage, setStage] = useState<"all" | CmaStage>(initialStage);
  const [paperCode, setPaperCode] = useState(initialPaperCode);
  const [chapter, setChapter] = useState(initialChapter);
  const [difficulty, setDifficulty] = useState<"all" | "easy" | "medium" | "hard">("all");
  const [questionCount, setQuestionCount] = useState(initialCount);
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [perSectionSeconds, setPerSectionSeconds] = useState(0);
  const [showBuilder, setShowBuilder] = useState(true);
  const [startingKey, setStartingKey] = useState<string | null>(null);
  const [progressCounts, setProgressCounts] = useState<{
    newCount: number;
    revisionCount: number;
    totalUniquePool: number;
  }>({ newCount: 0, revisionCount: 0, totalUniquePool: 0 });
  const [sessionPreview, setSessionPreview] = useState<{
    requestedCount: number;
    rawRequestedCount: number;
    actualCount: number;
    newCountInSession: number;
    revisionCountInSession: number;
    fallbackCountInSession: number;
    shortfallReason: string | null;
    summaryLabel: string;
    isGuestLimited?: boolean;
  } | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resettingProgress, setResettingProgress] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    runOneTimeClientProgressMigration();
  }, []);

  useEffect(() => {
    if (!initialTrackParam && activeCourseSlug) {
      setTrackSlug(activeCourseSlug);
    }
  }, [activeCourseSlug, initialTrackParam]);

  const stagePapers = getCmaPapersByStage(stage);
  const selectedPaperObj =
    paperCode !== "all"
      ? CMA_SYLLABUS_2022.find((p) => p.paperCode === paperCode) ?? null
      : null;

  const refreshProgressCounts = useCallback(async () => {
    const q = new URLSearchParams({
      track: trackSlug,
      mode: chapter !== "all" ? "chapter" : "mock",
      requestedCount: String(questionCount),
    });
    if (trackSlug === "cma" && stage !== "all") q.set("stage", stage);
    if (trackSlug === "cma" && paperCode !== "all") q.set("paperCode", paperCode);
    if (trackSlug === "cma" && chapter !== "all") q.set("chapter", chapter);
    if (subjectId !== "all") q.set("subjectId", subjectId);
    if (topicId !== "all") q.set("topicId", topicId);
    if (difficulty !== "all") q.set("difficulty", difficulty);

    const r = await fetch(`/api/question-progress?${q.toString()}`);
    if (r.ok) {
      const d = await r.json();
      setProgressCounts({
        newCount: d.newCount ?? 0,
        revisionCount: d.revisionCount ?? 0,
        totalUniquePool: d.totalUniquePool ?? 0,
      });
      setSessionPreview(d.sessionPreview ?? null);
    }
  }, [trackSlug, stage, paperCode, chapter, subjectId, topicId, difficulty, questionCount]);

  useEffect(() => {
    fetch(`/api/courses?track=${trackSlug}`)
      .then((r) => r.json())
      .then((d) => setCourseSubjects(d.subjects || []));

    fetch(`/api/tests?track=${trackSlug}`)
      .then((r) => r.json())
      .then((d) => setRecentAttempts(d.recentAttempts || []));
  }, [trackSlug]);

  useEffect(() => {
    refreshProgressCounts();
  }, [refreshProgressCounts]);

  async function handleResetProgress() {
    setResettingProgress(true);
    try {
      const res = await fetch("/api/question-progress?mode=mock", { method: "DELETE" });
      await fetch("/api/question-progress?mode=chapter", { method: "DELETE" });
      if (res.ok) {
        setConfirmResetOpen(false);
        setStatusMsg("Mock & chapter attempt progress cleared. Fresh cycle ready!");
        await refreshProgressCounts();
        setTimeout(() => setStatusMsg(null), 3500);
      }
    } finally {
      setResettingProgress(false);
    }
  }

  async function launchTest(key: string, payload: Record<string, unknown>) {
    setError(null);
    setStartingKey(key);
    try {
      const res = await fetch("/api/tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackSlug, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not start test");
        return;
      }
      router.push(`/tests/${data.attemptId}`);
    } finally {
      setStartingKey(null);
    }
  }

  const activeSubject = courseSubjects.find((s) => String(s.id) === subjectId);
  const paperSubject =
    trackSlug === "cma" && selectedPaperObj
      ? courseSubjects.find((s) => s.name === selectedPaperObj.subjectName)
      : undefined;
  const stageSubjectNameSet =
    trackSlug === "cma" && stage !== "all"
      ? new Set(stagePapers.map((p) => p.subjectName))
      : null;

  const scopedSubjects = activeSubject
    ? [activeSubject]
    : paperSubject
      ? [paperSubject]
      : stageSubjectNameSet
        ? courseSubjects.filter((s) => stageSubjectNameSet.has(s.name))
        : courseSubjects;

  const filteredTopics = scopedSubjects.flatMap((s) => s.topics);
  const importantTopics = scopedSubjects.flatMap((s) =>
    s.topics
      .filter((t) => t.isImportant || t.isStarred)
      .map((t) => ({ ...t, subjectId: s.id, subjectName: s.name }))
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Structured Mock Tests</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Pick your Course → choose a Subject Mock Test, ★ Important Topic Test, or Custom Builder.
          </p>
        </div>
        <div className="flex gap-1.5">
          {(["bcom", "bsc", "cma"] as const).map((slug) => (
            <button
              key={slug}
              type="button"
              onClick={() => {
                setTrackSlug(slug);
                setSubjectId("all");
                setTopicId("all");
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
      </div>

      {error && (
        <p className="rounded-2xl bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-600">{error}</p>
      )}
      {statusMsg && (
        <p className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          {statusMsg}
        </p>
      )}

      {/* No-Repeat Pool Summary, Revise Mistakes & Reset Progress */}
      <section className="rounded-[26px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="space-y-0.5">
            <p className="text-xs font-extrabold uppercase text-[#5B4CE0]">
              No-Repeat Exam Engine
            </p>
            <p className="text-sm font-black">
              {progressCounts.newCount} new / {progressCounts.revisionCount} revision
              <span className="text-xs font-semibold text-slate-400 ml-1.5">
                ({progressCounts.totalUniquePool} total in filter)
              </span>
            </p>
            {sessionPreview && (
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Session ready: <strong>{sessionPreview.summaryLabel}</strong>
              </p>
            )}
            {sessionPreview?.shortfallReason && (
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                {sessionPreview.shortfallReason}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={startingKey === "revise" || progressCounts.revisionCount === 0}
              onClick={() =>
                launchTest("revise", {
                  mode: "revise_mistakes",
                  stage: trackSlug === "cma" && stage !== "all" ? stage : undefined,
                  paperCode: trackSlug === "cma" && paperCode !== "all" ? paperCode : undefined,
                  chapter: trackSlug === "cma" && chapter !== "all" ? chapter : undefined,
                  subjectId: subjectId === "all" ? undefined : Number(subjectId),
                  topicId: topicId === "all" ? undefined : Number(topicId),
                  questionCount: Math.min(25, progressCounts.revisionCount),
                  durationMinutes: 20,
                  title: `Revise Mistakes (${Math.min(25, progressCounts.revisionCount)} Qs)`,
                })
              }
              className="min-h-[44px] px-4 rounded-full bg-orange-600 hover:bg-orange-700 disabled:opacity-45 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {startingKey === "revise"
                ? "Starting..."
                : `Revise Mistakes (${Math.min(25, progressCounts.revisionCount)})`}
            </button>

            {(() => {
              const fullMockTarget = Math.min(100, progressCounts.totalUniquePool);
              return (
                <button
                  type="button"
                  disabled={startingKey === "full100" || fullMockTarget === 0}
                  onClick={() =>
                    launchTest("full100", {
                      stage: trackSlug === "cma" && stage !== "all" ? stage : undefined,
                      paperCode: trackSlug === "cma" && paperCode !== "all" ? paperCode : undefined,
                      chapter: trackSlug === "cma" && chapter !== "all" ? chapter : undefined,
                      subjectId: subjectId === "all" ? undefined : Number(subjectId),
                      topicId: topicId === "all" ? undefined : Number(topicId),
                      questionCount: fullMockTarget,
                      durationMinutes: Math.max(10, Math.round(fullMockTarget * 1.8)),
                      title: `${trackSlug.toUpperCase()} Full Mock (${fullMockTarget} Qs)`,
                    })
                  }
                  className="min-h-[44px] px-4 rounded-full bg-[#1C1C22] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-45"
                >
                  <Play className="h-3.5 w-3.5" />
                  {fullMockTarget > 0 ? `${fullMockTarget}-Q Full Mock` : "Full Mock"}
                </button>
              );
            })()}

            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="min-h-[44px] px-3.5 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5"
            >
              <Trash2 className="h-3.5 w-3.5 text-rose-500" /> Reset progress
            </button>
          </div>
        </div>

        {trackSlug === "cma" && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <select
              value={stage}
              onChange={(e) => {
                setStage(e.target.value as typeof stage);
                setPaperCode("all");
                setChapter("all");
                setSubjectId("all");
                setTopicId("all");
              }}
              aria-label="Filter by CMA Stage"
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
              }}
              aria-label="Filter by CMA Paper"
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
              }}
              aria-label="Filter by CMA Chapter"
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
      </section>

      {/* 1. Full Course & Subject Structured Mock Tests */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold uppercase text-slate-400">
          Subject-Wise Timed Mock Tests ({courseSubjects.length} Subjects)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {courseSubjects.map((sub, idx) => {
            const subTargetQ = Math.min(20, sub.questionCount);
            const subTargetMins = Math.max(5, Math.round(subTargetQ * 1.25));
            return (
              <div
                key={sub.id}
                className={`rounded-[26px] p-5 flex flex-col justify-between ${
                  idx % 2 === 0
                    ? "bg-[#EFEAFE] dark:bg-violet-950/40"
                    : "bg-[#E5F4EC] dark:bg-emerald-950/40"
                }`}
              >
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-500 mb-1">
                    {trackSlug.toUpperCase()} • {sub.topicCount} Topics • {sub.questionCount} Qs
                  </p>
                  <h3 className="text-base font-extrabold">{sub.name} — Mock Test</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {subTargetQ} Question{subTargetQ === 1 ? "" : "s"} • {subTargetMins} Minutes • Server-synced timer
                  </p>
                  {subTargetQ < 20 && subTargetQ > 0 && (
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 mt-1">
                      Only {sub.questionCount} questions available for this subject.
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 mt-4">
                  <button
                    type="button"
                    disabled={startingKey === `sub-${sub.id}` || subTargetQ === 0}
                    onClick={() =>
                      launchTest(`sub-${sub.id}`, {
                        subjectId: sub.id,
                        questionCount: subTargetQ,
                        durationMinutes: subTargetMins,
                        title: `${sub.name} Mock Test (${subTargetQ} Qs)`,
                      })
                    }
                    className="min-h-[44px] px-4 rounded-full bg-[#7C6CF6] disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {startingKey === `sub-${sub.id}`
                      ? "Starting..."
                      : `Start ${subTargetQ}-Q Mock`}
                  </button>
                  <Link
                    href={`/courses/${sub.id}?track=${trackSlug}`}
                    className="min-h-[44px] px-3.5 rounded-full bg-white/85 dark:bg-slate-900 text-xs font-bold inline-flex items-center"
                  >
                    View Topics
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Important ★ Topic Drills */}
      <section className="rounded-[26px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold text-base flex items-center gap-2">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            Important Topic Quick Mock Tests
          </h2>
          <button
            type="button"
            disabled={startingKey === "adaptive-week"}
            onClick={() =>
              launchTest("adaptive-week", {
                adaptive: true,
                questionCount: 10,
                durationMinutes: 12,
                title: `${trackSlug.toUpperCase()} Adaptive Mock of the Week`,
              })
            }
            className="h-9 px-3.5 rounded-full bg-[#EFEAFE] text-[#5B4CE0] text-xs font-bold inline-flex items-center gap-1"
          >
            <Sparkles className="h-3.5 w-3.5" /> Adaptive Mix
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {importantTopics.map((t) => {
            const topTargetQ = Math.min(25, t.questionCount);
            return (
              <div
                key={t.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-400 truncate">{t.subjectName}</p>
                  <p className="text-sm font-bold truncate">{t.name}</p>
                  <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                    {topTargetQ} Question{topTargetQ === 1 ? "" : "s"} ({t.questionCount} in pool)
                  </p>
                </div>
                <button
                  type="button"
                  disabled={startingKey === `top-${t.id}` || topTargetQ === 0}
                  onClick={() =>
                    launchTest(`top-${t.id}`, {
                      subjectId: t.subjectId,
                      topicId: t.id,
                      questionCount: topTargetQ,
                      durationMinutes: Math.max(5, Math.round(topTargetQ * 1.2)),
                      title: `${t.name} Topic Test (${topTargetQ} Qs)`,
                    })
                  }
                  className="min-h-[44px] px-3.5 rounded-full bg-[#1C1C22] disabled:opacity-45 text-white text-xs font-bold shrink-0"
                >
                  {startingKey === `top-${t.id}` ? "..." : `Start (${topTargetQ} Q)`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Custom Test Builder Toggle */}
      <section className="rounded-[26px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <button
          type="button"
          onClick={() => setShowBuilder((v) => !v)}
          className="w-full flex items-center justify-between text-left"
        >
          <span className="font-extrabold text-base flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#7C6CF6]" />
            Custom Mock Test Builder
          </span>
          <span className="text-xs font-bold text-[#7C6CF6]">
            {showBuilder ? "Hide" : "Customize Subject, Topic & Timer"}
          </span>
        </button>

        {showBuilder && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              launchTest("custom", {
                stage: trackSlug === "cma" && stage !== "all" ? stage : undefined,
                paperCode: trackSlug === "cma" && paperCode !== "all" ? paperCode : undefined,
                chapter: trackSlug === "cma" && chapter !== "all" ? chapter : undefined,
                subjectId: subjectId === "all" ? undefined : Number(subjectId),
                topicId: topicId === "all" ? undefined : Number(topicId),
                difficulty,
                questionCount,
                durationMinutes,
                perSectionSeconds: perSectionSeconds > 0 ? perSectionSeconds : undefined,
              });
            }}
            className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setTopicId("all");
                  if (e.target.value !== "all") {
                    setStage("all");
                    setPaperCode("all");
                    setChapter("all");
                  }
                }}
                className="h-11 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="all">All Subjects</option>
                {courseSubjects.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                value={topicId}
                onChange={(e) => {
                  setTopicId(e.target.value);
                  if (e.target.value !== "all") {
                    setChapter("all");
                  }
                }}
                className="h-11 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="all">All Topics</option>
                {filteredTopics.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.isImportant ? "★ " : ""}
                    {t.name}
                  </option>
                ))}
              </select>

              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                className="h-11 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="all">Mixed Difficulty</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <select
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="min-h-[44px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {[5, 10, 20, 30, 50, 100].map((c) => (
                  <option key={c} value={c}>
                    {c} Questions
                  </option>
                ))}
              </select>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="min-h-[44px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {[5, 10, 15, 25, 45, 60, 120, 180].map((m) => (
                  <option key={m} value={m}>
                    {m} Min
                  </option>
                ))}
              </select>
              <select
                value={perSectionSeconds}
                onChange={(e) => setPerSectionSeconds(Number(e.target.value))}
                className="min-h-[44px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value={0}>Single Timer</option>
                <option value={60}>60s/Q Alert</option>
                <option value={90}>90s/Q Alert</option>
              </select>
            </div>

            {sessionPreview && (
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs space-y-1">
                <p className="font-bold text-slate-800 dark:text-slate-100">
                  Start Preview: {sessionPreview.summaryLabel}
                </p>
                {sessionPreview.shortfallReason && (
                  <p className="font-semibold text-amber-700 dark:text-amber-300">
                    {sessionPreview.shortfallReason}
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={startingKey === "custom" || (sessionPreview ? sessionPreview.actualCount === 0 : false)}
              className="min-h-[44px] px-6 rounded-full bg-[#7C6CF6] disabled:opacity-45 text-white text-sm font-bold inline-flex items-center gap-2"
            >
              <Play className="h-4 w-4" />
              {startingKey === "custom"
                ? "Preparing..."
                : `Start Custom Test (${sessionPreview ? sessionPreview.actualCount : questionCount} Qs)`}
            </button>
          </form>
        )}
      </section>

      {/* Test History */}
      <section className="rounded-[26px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="font-extrabold text-base mb-3">Your Test History</h2>
        {recentAttempts.length === 0 ? (
          <p className="text-sm text-slate-500">No tests attempted yet.</p>
        ) : (
          <div className="space-y-2.5">
            {recentAttempts.map((a) => (
              <Link
                key={a.id}
                href={a.status === "in_progress" ? `/tests/${a.id}` : `/tests/${a.id}/result`}
                className="flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 min-h-[44px]"
              >
                <div>
                  <p className="font-bold text-sm">{a.title}</p>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                    {a.status === "in_progress" ? (
                      <>
                        <Clock className="h-3.5 w-3.5 text-amber-500" /> In progress — tap to resume
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> {a.score}/
                        {a.totalQuestions} ({a.accuracy}%)
                      </>
                    )}
                  </p>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#EFEAFE] text-[#5B4CE0]">
                  {a.status === "in_progress" ? "Resume" : "Result"}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
          <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto scroll-touch rounded-[26px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4">
            <h2 className="text-base font-extrabold">Reset Mock Progress?</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              This clears your seen/attempted history in Mock &amp; Chapter modes so all questions become <strong>new</strong> again.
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
                disabled={resettingProgress}
                onClick={handleResetProgress}
                className="flex-1 min-h-[44px] rounded-full bg-rose-600 text-white text-xs font-extrabold"
              >
                {resettingProgress ? "Resetting..." : "Confirm Reset"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TestsHubPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading mock tests...</div>}>
      <TestsHubInner />
    </Suspense>
  );
}
