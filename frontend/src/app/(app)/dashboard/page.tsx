"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Flame,
  Snowflake,
  Flag,
  ArrowRight,
  ArrowUpRight,
  Share2,
  GraduationCap,
  Sparkles,
  PlayCircle,
  BookOpen,
  Gamepad2,
  HeartHandshake,
  Bell,
  Lock,
  Star,
  Zap,
  SlidersHorizontal,
} from "lucide-react";
import { ShareStreakModal } from "@/components/streak/ShareStreakModal";
import { BotanicalWatermark, FlowerLinesWatermark } from "@/components/ui/BotanicalDecor";
import { useCourse } from "@/components/providers/CourseProvider";

interface DashboardData {
  user: {
    nickname: string;
    avatarId: string;
    trackSlug: "bcom" | "bsc" | "cma";
    semester: number;
    examDate: string | null;
    referralCode: string;
  };
  streak: {
    current: number;
    longest: number;
    freezes: number;
    activeToday: boolean;
    secondsUntilMidnight: number;
    activeDates: string[];
  };
  totalXp: number;
  badges: Array<{ id: number; slug: string; name: string; description: string }>;
  dueRetryCount: number;
  pendingTasksCount?: number;
  examCountdowns?: Array<{ subjectId: number; subjectName: string; examDate: string; daysLeft: number }>;
  weakTopics: Array<{ topicId: number; topicName: string; accuracy: number; total: number }>;
  recentTests: Array<{
    id: number;
    title: string;
    score: number;
    totalQuestions: number;
    accuracy: number;
    status: string;
  }>;
  todayTask: { title: string; description: string; href: string; cta: string };
  resume: {
    inProgressTest: { id: number; title: string } | null;
    lastLesson: { lessonId: number; title: string; currentCard: number } | null;
    lastNote: { id: number; title: string } | null;
  };
  streakShare: { shareId: string; isPublic: boolean } | null;
}

interface CourseOverview {
  currentTrack: { slug: "bcom" | "bsc" | "cma"; name: string } | null;
  subjectCount: number;
  totalTopics: number;
  subjects: Array<{
    id: number;
    name: string;
    topicCount: number;
    questionCount: number;
    importantTopicCount: number;
    estimatedMins: number;
  }>;
}

interface LiveFeedData {
  todaysConcept: {
    id: number;
    title: string;
    summary: string;
    sourceUrl: string;
    sourceName: string;
    asOfDate: string;
  } | null;
  examAlerts: Array<{
    id: number;
    title: string;
    summary: string;
    asOfDate: string;
  }>;
  updatedThisWeek: Array<{ id: number }>;
  adaptiveDifficulty: string;
  mockTestOfWeek: { title: string };
}

function buildTwoWeekGrid() {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const start = new Date(now.getTime() - 4 * 86_400_000);
  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date(start.getTime() + i * 86_400_000);
    const iso = d.toISOString().slice(0, 10);
    return {
      dateNum: d.getDate(),
      iso,
      isToday: iso === todayIso,
      dayShort: d.toLocaleDateString("en-US", { weekday: "short" }),
    };
  });
}

export default function DashboardPage() {
  const router = useRouter();
  const { openQuickTask } = useCourse();
  const [data, setData] = useState<DashboardData | null>(null);
  const [courseOverview, setCourseOverview] = useState<CourseOverview | null>(null);
  const [liveFeed, setLiveFeed] = useState<LiveFeedData | null>(null);
  const [sponsors, setSponsors] = useState<
    Array<{ id: number; title: string; description: string; targetUrl: string; badgeLabel: string }>
  >([]);
  const [activeTab, setActiveTab] = useState<"today" | "learning" | "weekly">("today");
  const [weeklyGoal, setWeeklyGoal] = useState("");
  const [goalSaved, setGoalSaved] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [startingAdaptive, setStartingAdaptive] = useState(false);

  useEffect(() => {
    setWeeklyGoal(localStorage.getItem("sp_weekly_goal") || "");
    fetch("/api/dashboard").then((r) => r.json()).then(setData);
    fetch("/api/courses").then((r) => r.json()).then(setCourseOverview).catch(() => {});
    fetch("/api/live/feed").then((r) => r.json()).then(setLiveFeed).catch(() => {});
    fetch("/api/sponsors").then((r) => r.json()).then((d) => setSponsors(d.sponsors || [])).catch(() => {});
  }, []);

  function saveGoal(e: React.FormEvent) {
    e.preventDefault();
    localStorage.setItem("sp_weekly_goal", weeklyGoal);
    setGoalSaved(true);
    setTimeout(() => setGoalSaved(false), 1800);
  }

  async function startAdaptiveMock() {
    setStartingAdaptive(true);
    try {
      const res = await fetch("/api/tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: liveFeed?.mockTestOfWeek?.title || "Mock Test of the Week",
          questionCount: 10,
          durationMinutes: 12,
          adaptive: true,
        }),
      });
      const json = await res.json();
      if (res.ok && json.attemptId) router.push(`/tests/${json.attemptId}`);
      else router.push("/tests");
    } finally {
      setStartingAdaptive(false);
    }
  }

  if (!data) {
    return (
      <div className="max-w-md md:max-w-3xl mx-auto space-y-4 animate-pulse">
        <div className="h-12 w-48 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-44 rounded-[28px] bg-slate-200 dark:bg-slate-800" />
        <div className="h-52 rounded-[28px] bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  const twoWeeks = buildTwoWeekGrid();
  const activeSet = new Set(data.streak.activeDates);
  const first7 = twoWeeks.slice(0, 7);
  const studiedCount = first7.filter((d) => activeSet.has(d.iso)).length;
  const weeklyPct = Math.min(100, Math.max(20, Math.round(((studiedCount + 1) / 7) * 100)));
  const selectedSlug = courseOverview?.currentTrack?.slug || data.user.trackSlug;

  return (
    <div className="max-w-md md:max-w-5xl mx-auto space-y-5">
      {/* Screen 1 Header */}
      <section className="space-y-3.5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#7C6CF6]">
              @{data.user.nickname} • {selectedSlug.toUpperCase()}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
              Start Your Journey
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="h-10 px-3.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
          >
            <Share2 className="h-3.5 w-3.5 text-[#7C6CF6]" />
            <span>{data.streak.current}d</span>
          </button>
        </div>

        {/* 3 Pill Switcher (Today | Learning plan | Weekly plan) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {[
            { id: "today", label: "Today" },
            { id: "learning", label: "Learning plan" },
            { id: "weekly", label: "Weekly plan" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`h-9 px-4 rounded-full text-xs font-bold transition-colors shrink-0 ${
                activeTab === t.id
                  ? "bg-[#7C6CF6] text-white shadow-xs"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Goal Pill Input */}
        <form
          onSubmit={saveGoal}
          className="flex items-center gap-2 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-1.5 pl-2.5 shadow-xs"
        >
          <span className="h-8 w-8 rounded-full bg-[#EFEAFE] text-[#7C6CF6] inline-flex items-center justify-center shrink-0">
            <Flag className="h-4 w-4" />
          </span>
          <input
            type="text"
            value={weeklyGoal}
            onChange={(e) => setWeeklyGoal(e.target.value)}
            placeholder="Set your weekly goal!"
            className="flex-1 bg-transparent text-xs sm:text-sm outline-none"
          />
          <button
            type="submit"
            aria-label="Save weekly goal"
            className="h-8 px-3 rounded-full hover:bg-slate-100 text-xs font-bold text-slate-500"
          >
            {goalSaved ? "Saved ✓" : <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
      </section>

      {/* SCREEN 1 CONTENT: Swipeable Hero Cards + 2-Col Lessons + Course->Subjects Explorer */}
      {activeTab === "today" && (
        <div className="space-y-5">
          {/* Highlighted AI Doubt Coach Card */}
          <Link
            href="/ai-coach"
            className="block rounded-[26px] bg-gradient-to-r from-[#5B4CE0] via-[#7C6CF6] to-[#FF6B2C] p-4 sm:p-5 text-white shadow-md hover:opacity-95 transition"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-white/25 px-2.5 py-0.5 text-[10px] font-black uppercase">
                    ✨ Featured • 100% Free
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold leading-snug">
                  Ask AI Doubt Coach ({selectedSlug.toUpperCase()})
                </h2>
                <p className="text-xs text-white/90 leading-snug">
                  Instant step-by-step answers, worked numericals, practice MCQs & photo help.
                </p>
              </div>
              <span className="h-11 w-11 rounded-full bg-white text-[#5B4CE0] inline-flex items-center justify-center shrink-0 shadow-sm">
                <Sparkles className="h-5 w-5" />
              </span>
            </div>
          </Link>

          {/* Swipeable Pastel Hero Cards with Botanical Watermarks & Stacked Avatars */}
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 snap-x">
            <div className="w-[82%] min-w-[235px] sm:w-auto sm:min-w-[285px] flex-1 snap-start rounded-[26px] bg-[#E7DFF9] dark:bg-violet-950/40 p-4 sm:p-5 relative overflow-hidden flex flex-col justify-between min-h-[195px]">
              <BotanicalWatermark className="w-32 h-32 absolute -bottom-4 -right-4 text-[#C6B7F3]" />

              <div className="flex items-center justify-between relative z-10">
                <span className="h-9 w-9 rounded-full bg-white/85 inline-flex items-center justify-center text-[#5B4CE0]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="flex -space-x-2">
                  {["🦉", "🦊", "🦁"].map((em) => (
                    <span
                      key={em}
                      className="h-7 w-7 rounded-full bg-white border-2 border-[#E7DFF9] flex items-center justify-center text-xs"
                    >
                      {em}
                    </span>
                  ))}
                </div>
              </div>

              <div className="relative z-10 my-3">
                <p className="text-[11px] font-bold text-[#5B4CE0] mb-1">Today&apos;s Concept</p>
                <h2 className="font-extrabold text-base leading-snug">
                  {liveFeed?.todaysConcept?.title || data.todayTask.title}
                </h2>
              </div>

              <div className="flex items-end justify-between relative z-10">
                <div>
                  <p className="text-[10px] font-semibold text-slate-500">Freshness</p>
                  <p className="text-xs font-extrabold">
                    {liveFeed?.todaysConcept?.asOfDate || "Today"}
                  </p>
                </div>
                <Link
                  href={data.todayTask.href}
                  aria-label="Open Today's Concept"
                  className="h-10 w-10 rounded-full bg-[#7C6CF6] text-white inline-flex items-center justify-center shadow-sm"
                >
                  <ArrowUpRight className="h-5 w-5" />
                </Link>
              </div>
            </div>

            <div className="w-[82%] min-w-[235px] sm:w-auto sm:min-w-[285px] flex-1 snap-start rounded-[26px] bg-[#D9EFE5] dark:bg-emerald-950/40 p-4 sm:p-5 relative overflow-hidden flex flex-col justify-between min-h-[195px]">
              <BotanicalWatermark className="w-32 h-32 absolute -bottom-4 -right-4 text-[#A7DEC5]" />

              <div className="flex items-center justify-between relative z-10">
                <span className="h-9 w-9 rounded-full bg-white/85 inline-flex items-center justify-center text-emerald-700">
                  <Zap className="h-4 w-4" />
                </span>
                <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                  Adaptive: {liveFeed?.adaptiveDifficulty || "medium"}
                </span>
              </div>

              <div className="relative z-10 my-3">
                <p className="text-[11px] font-bold text-emerald-800 mb-1">Mock Test of the Week</p>
                <h2 className="font-extrabold text-base leading-snug">
                  {liveFeed?.mockTestOfWeek?.title || "Weekly Timed Mock"}
                </h2>
              </div>

              <div className="flex items-end justify-between relative z-10">
                <div>
                  <p className="text-[10px] font-semibold text-slate-500">Duration</p>
                  <p className="text-xs font-extrabold">12 Min • 10 Qs</p>
                </div>
                <button
                  type="button"
                  disabled={startingAdaptive}
                  onClick={startAdaptiveMock}
                  aria-label="Start Mock Test of the Week"
                  className="h-10 w-10 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center shadow-sm"
                >
                  <ArrowUpRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>

          {/* 2-Column Lesson Cards (Periwinkle + Blush matching Screen 1 bottom) */}
          <div className="grid grid-cols-2 gap-3.5">
            <Link
              href="/lessons"
              className="rounded-[26px] bg-[#D0DAFF] dark:bg-blue-950/40 p-4 min-h-[125px] flex flex-col justify-between relative overflow-hidden"
            >
              <FlowerLinesWatermark className="w-24 h-24 absolute -bottom-3 -right-3 text-blue-500" />
              <div className="flex items-center gap-2 relative z-10">
                <span className="h-8 w-8 rounded-full bg-white/85 inline-flex items-center justify-center">
                  <PlayCircle className="h-4 w-4 text-blue-700" />
                </span>
                <div>
                  <p className="text-xs font-extrabold">Lesson 1</p>
                  <p className="text-[10px] text-slate-600">10-Min Cards</p>
                </div>
              </div>
              <p className="text-xs font-bold relative z-10">Daily Bite-Sized Concept →</p>
            </Link>

            <Link
              href="/retry"
              className="rounded-[26px] bg-[#FADCE6] dark:bg-rose-950/40 p-4 min-h-[125px] flex flex-col justify-between relative overflow-hidden"
            >
              <FlowerLinesWatermark className="w-24 h-24 absolute -bottom-3 -right-3 text-rose-400" />
              <div className="flex items-center gap-2 relative z-10">
                <span className="h-8 w-8 rounded-full bg-white/85 inline-flex items-center justify-center">
                  <Lock className="h-4 w-4 text-rose-600" />
                </span>
                <div>
                  <p className="text-xs font-extrabold">Retry Queue</p>
                  <p className="text-[10px] text-slate-600">{data.dueRetryCount} Due</p>
                </div>
              </div>
              <p className="text-xs font-bold relative z-10">Fix Mistakes (1/3/7/14d) →</p>
            </Link>
          </div>
        </div>
      )}

      {/* SCREEN 2 REPLICA: Factor Frequency + Weekly Progress + Study Day Hatched Bars */}
      {(activeTab === "weekly" || activeTab === "learning") && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-base">Factor Frequency</h2>
              <div className="flex gap-1.5">
                <span className="h-8 w-8 rounded-full bg-[#F6F6FA] dark:bg-slate-800 inline-flex items-center justify-center">
                  <Zap className="h-3.5 w-3.5 text-slate-600" />
                </span>
                <span className="h-8 w-8 rounded-full bg-[#F6F6FA] dark:bg-slate-800 inline-flex items-center justify-center">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-slate-600" />
                </span>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-slate-400">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {twoWeeks.map((d) => {
                const studied = activeSet.has(d.iso);
                return (
                  <span
                    key={d.iso}
                    className={`h-9 w-9 mx-auto rounded-full flex items-center justify-center text-xs font-bold relative ${
                      d.isToday
                        ? "bg-[#7C6CF6] text-white shadow-sm"
                        : studied
                        ? "bg-[#D9D2FD] text-[#5B4CE0]"
                        : "bg-[#F6F6FA] dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {d.dateNum}
                    {studied && (
                      <span className="absolute -bottom-1 h-1.5 w-1.5 rounded-full bg-[#1C1C22]" />
                    )}
                  </span>
                );
              })}
            </div>

            {/* Lavender Weekly Progress Card matching Screen 2 */}
            <div className="rounded-[22px] bg-[#C5B9FA] dark:bg-violet-950/60 p-4 flex items-center justify-between gap-4 text-[#1C1C22] dark:text-white">
              <div>
                <p className="text-sm font-extrabold">Weekly Progress</p>
                <p className="text-xs opacity-80">{7 - studiedCount} Days Left</p>
              </div>
              <div className="flex items-center gap-2 bg-white/85 dark:bg-slate-900 rounded-full px-3.5 py-2">
                <div className="w-16 h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full bg-[#7C6CF6]" style={{ width: `${weeklyPct}%` }} />
                </div>
                <span className="text-xs font-black text-[#5B4CE0]">{weeklyPct}%</span>
              </div>
            </div>
          </section>

          {/* Study Day Vertical Pill Bars with Hatched Pattern */}
          <section className="rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 flex flex-col justify-between shadow-xs">
            <div className="flex items-center gap-3 mb-4">
              <span className="h-9 w-9 rounded-2xl bg-[#EFEAFE] text-[#7C6CF6] inline-flex items-center justify-center">
                <Flame className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-extrabold text-sm">Study Day {data.streak.current || 1}</h2>
                <p className="text-[11px] text-slate-400">
                  {new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2.5 items-end h-44 pt-4">
              {first7.map((d, idx) => {
                const studied = activeSet.has(d.iso);
                const height = d.isToday ? 86 : studied ? 72 : 42 + ((idx * 17) % 35);
                return (
                  <div key={d.iso} className="flex flex-col items-center justify-end h-full gap-1.5">
                    {d.isToday ? (
                      <span className="rounded-full bg-[#1C1C22] text-white px-2.5 py-0.5 text-[10px] font-bold">
                        {d.dayShort}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400">{d.dayShort}</span>
                    )}
                    <div
                      className="w-full max-w-8 rounded-full border border-slate-200/70"
                      style={
                        d.isToday
                          ? { height: `${height}%`, backgroundColor: "#7C6CF6" }
                          : {
                              height: `${height}%`,
                              backgroundImage:
                                "repeating-linear-gradient(135deg, #F3F3F8, #F3F3F8 4px, #E4E4EE 4px, #E4E4EE 7px)",
                            }
                      }
                    />
                    <span className="text-[11px] font-semibold text-slate-400">{d.dateNum}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* STRUCTURED COURSE -> SUBJECTS -> TOPICS FLOW RIGHT ON HOME */}
      <section className="rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-extrabold text-base">
              Your {selectedSlug.toUpperCase()} Subjects ({courseOverview?.subjectCount || 0}) → Tap for Topics ★
            </h2>
            <p className="text-xs text-slate-500">
              Strictly course-scoped to {selectedSlug.toUpperCase()}. Switch courses safely in Settings.
            </p>
          </div>
          <Link
            href="/profile#switch-course"
            className="h-9 px-3.5 rounded-full bg-[#EFEAFE] text-[#5B4CE0] text-xs font-extrabold inline-flex items-center shrink-0"
          >
            Switch Course →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {(courseOverview?.subjects || []).slice(0, 6).map((sub, idx) => (
            <Link
              key={sub.id}
              href={`/courses/${sub.id}?track=${selectedSlug}`}
              className={`rounded-[24px] p-4 flex items-center justify-between gap-3 ${
                idx % 2 === 0 ? "bg-[#D9EFE5] dark:bg-emerald-950/40" : "bg-[#EBE4FC] dark:bg-violet-950/40"
              }`}
            >
              <div>
                <div className="flex items-center gap-2 mb-1 min-w-0">
                  <span className="font-extrabold text-sm leading-snug break-words">{sub.name}</span>
                </div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {sub.topicCount} Topics • {sub.questionCount} Qs •{" "}
                  <span className="inline-flex items-center gap-0.5 text-amber-700">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {sub.importantTopicCount} Important
                  </span>
                </p>
              </div>
              <span className="h-9 px-3 rounded-full bg-white/85 dark:bg-slate-900 text-xs font-bold inline-flex items-center gap-1 shrink-0">
                Topics <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Quick Tools Row (Screen 3 Segmented Summary + Shortcuts) */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link href="/tests" className="rounded-[22px] bg-[#E7EEFF] dark:bg-blue-950/40 p-4 font-extrabold text-xs flex items-center justify-between">
          <span>Mock Tests</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link href="/questions" className="rounded-[22px] bg-[#EFEAFE] dark:bg-violet-950/40 p-4 font-extrabold text-xs flex items-center justify-between">
          <span>Question Bank</span>
          <BookOpen className="h-4 w-4" />
        </Link>
        <Link href="/games" className="rounded-[22px] bg-[#FCEBF1] dark:bg-rose-950/40 p-4 font-extrabold text-xs flex items-center justify-between">
          <span>Skill Games</span>
          <Gamepad2 className="h-4 w-4" />
        </Link>
        <Link href="/wellbeing" className="rounded-[22px] bg-[#E5F4EC] dark:bg-teal-950/40 p-4 font-extrabold text-xs flex items-center justify-between">
          <span>Wellbeing</span>
          <HeartHandshake className="h-4 w-4" />
        </Link>
      </section>

      {/* Labeled Partner Slot */}
      {sponsors.length > 0 && (
        <section className="rounded-[24px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3">
          <div>
            <span className="inline-block rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-500 mb-1">
              {sponsors[0].badgeLabel}
            </span>
            <p className="text-sm font-bold">{sponsors[0].title}</p>
            <p className="text-xs text-slate-500">{sponsors[0].description}</p>
          </div>
          <a
            href={sponsors[0].targetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-4 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center shrink-0"
          >
            View
          </a>
        </section>
      )}

      {/* Streak & Freezes quick pill */}
      <div className="flex items-center justify-center gap-4 text-xs text-slate-500 pb-2">
        <span className="inline-flex items-center gap-1"><Flame className="h-3.5 w-3.5 text-orange-500" /> {data.streak.current}d Streak</span>
        <span className="inline-flex items-center gap-1"><Snowflake className="h-3.5 w-3.5 text-sky-500" /> {data.streak.freezes} Freezes</span>
        <span className="inline-flex items-center gap-1"><GraduationCap className="h-3.5 w-3.5 text-[#7C6CF6]" /> {data.totalXp} XP</span>
      </div>

      <ShareStreakModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        streakCount={data.streak.current}
        referralCode={data.user.referralCode}
        initialShare={data.streakShare}
      />
    </div>
  );
}
