"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  GraduationCap,
  RefreshCw,
  Search,
  Star,
} from "lucide-react";
import { FlowerLinesWatermark } from "@/components/ui/BotanicalDecor";

interface CourseSubject {
  id: number;
  name: string;
  semester: number;
  description: string;
  syllabusSummary?: string;
  refreshCadence?: string;
  lastResearchedAt?: string | null;
  topicCount: number;
  questionCount: number;
  importantTopicCount: number;
  estimatedMins: number;
}

interface CoursesPayload {
  isAdmin?: boolean;
  tracks: Array<{ id: number; slug: "bcom" | "bsc" | "cma"; name: string; description: string }>;
  currentTrack: { id: number; slug: "bcom" | "bsc" | "cma"; name: string; description: string } | null;
  subjectCount: number;
  totalTopics: number;
  totalQuestions: number;
  subjects: CourseSubject[];
}

const PASTEL_CARDS = [
  { bg: "bg-[#D9EFE5] dark:bg-emerald-950/40", iconColor: "text-emerald-700" },
  { bg: "bg-[#EBE4FC] dark:bg-violet-950/40", iconColor: "text-[#5B4CE0]" },
  { bg: "bg-[#D6DFFC] dark:bg-blue-950/40", iconColor: "text-blue-700" },
  { bg: "bg-[#FCE4EC] dark:bg-rose-950/40", iconColor: "text-rose-600" },
];

function CoursesInner() {
  const params = useSearchParams();
  const initialTrack = params.get("track") || "";
  const [selectedTrack, setSelectedTrack] = useState(initialTrack);
  const [search, setSearch] = useState("");
  const [data, setData] = useState<CoursesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [refreshMsg, setRefreshMsg] = useState<string | null>(null);

  async function load(trackVal: string) {
    setLoading(true);
    const q = trackVal ? `?track=${encodeURIComponent(trackVal)}` : "";
    const res = await fetch(`/api/courses${q}`);
    const d: CoursesPayload = await res.json();
    setData(d);
    if (!trackVal && d.currentTrack) setSelectedTrack(d.currentTrack.slug);
    setLoading(false);
  }

  useEffect(() => {
    load(selectedTrack);
  }, [selectedTrack]);

  async function triggerAdminRefresh(payload: { subjectId?: number; trackSlug?: string }, key: string) {
    setRefreshingId(key);
    setRefreshMsg(null);
    try {
      const res = await fetch("/api/admin/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setRefreshMsg(json.error || "Refresh failed");
      } else {
        setRefreshMsg(
          payload.subjectId
            ? `Refreshed "${json.result?.subjectName}": ${json.result?.questionsPublished ?? 0} verified questions published.`
            : `Refreshed ${json.processed ?? 0} subjects in ${payload.trackSlug?.toUpperCase()}.`
        );
        await load(selectedTrack);
      }
    } finally {
      setRefreshingId(null);
    }
  }

  const activeTrackSlug = selectedTrack || data?.currentTrack?.slug || "bcom";
  const filteredSubjects = (data?.subjects || []).filter((s) =>
    !search.trim() ? true : s.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="max-w-md md:max-w-4xl mx-auto space-y-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard"
          aria-label="Back to Home"
          className="h-10 w-10 rounded-full bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 inline-flex items-center justify-center shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-lg font-extrabold">Courses</h1>
        <Link
          href="/dashboard#alerts"
          aria-label="Alerts"
          className="h-10 w-10 rounded-full bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 inline-flex items-center justify-center shadow-xs"
        >
          <Bell className="h-4 w-4" />
        </Link>
      </div>

      {/* Active Course Scope Header */}
      <section className="rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase">Active Course Workspace</p>
            <h2 className="text-base font-extrabold">
              {data?.currentTrack?.name || activeTrackSlug.toUpperCase()} Subjects
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {data?.isAdmin && (
              <button
                type="button"
                disabled={refreshingId === "course"}
                onClick={() => triggerAdminRefresh({ trackSlug: activeTrackSlug }, "course")}
                className="h-8 px-3 rounded-full bg-[#EFEAFE] text-[#5B4CE0] text-[11px] font-bold inline-flex items-center gap-1"
              >
                <RefreshCw className={`h-3 w-3 ${refreshingId === "course" ? "animate-spin" : ""}`} />
                {refreshingId === "course" ? "Researching..." : "Refresh Course Now"}
              </button>
            )}
            <Link
              href="/profile#switch-course"
              className="h-8 px-3 rounded-full border border-slate-200 dark:border-slate-700 text-[11px] font-bold inline-flex items-center"
            >
              Switch Course
            </Link>
          </div>
        </div>

        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search subjects (e.g. GST, Physics, Cost Audit)..."
            className="w-full h-10 rounded-full border border-slate-200 dark:border-slate-700 bg-[#F6F6FA] dark:bg-slate-800 pl-10 pr-4 text-xs sm:text-sm"
          />
        </div>
      </section>

      {refreshMsg && (
        <p className="rounded-2xl bg-[#EFEAFE] text-[#5B4CE0] p-3 text-xs font-bold">{refreshMsg}</p>
      )}

      {loading || !data ? (
        <div className="space-y-3">
          <div className="h-36 rounded-[26px] bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-40 rounded-[26px] bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
            <div className="h-40 rounded-[26px] bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
          </div>
        </div>
      ) : (
        <>
          {/* Overview Segmented Ring Card */}
          <section className="rounded-[26px] bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 flex items-center justify-between gap-4 shadow-xs">
            <div>
              <div className="flex items-center gap-2.5 mb-3">
                <span className="h-9 w-9 rounded-full bg-[#EFEAFE] text-[#7C6CF6] inline-flex items-center justify-center">
                  <BookOpen className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-extrabold text-sm">{data.currentTrack?.name} Curriculum</h2>
                  <p className="text-[11px] text-slate-400">
                    {data.subjectCount} Subjects • {data.totalTopics} Topics
                  </p>
                </div>
              </div>
              <ul className="space-y-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <li className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#7C6CF6]" />
                  {data.subjectCount} Full Subjects
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#8ED5B6]" />
                  {data.totalTopics} Ranked Important Topics
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F5AFC5]" />
                  {data.totalQuestions} Verified Questions
                </li>
              </ul>
            </div>

            <div className="relative h-28 w-28 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90">
                <circle cx="21" cy="21" r="15.9" fill="none" stroke="#7C6CF6" strokeWidth="4" strokeDasharray="48 52" strokeLinecap="round" />
                <circle cx="21" cy="21" r="15.9" fill="none" stroke="#A8DEC5" strokeWidth="4" strokeDasharray="24 76" strokeDashoffset="-52" strokeLinecap="round" />
                <circle cx="21" cy="21" r="15.9" fill="none" stroke="#F7BFD2" strokeWidth="4" strokeDasharray="20 80" strokeDashoffset="-80" strokeLinecap="round" />
              </svg>
              <div className="absolute h-16 w-16 rounded-full bg-[#EFEAFE] flex items-center justify-center">
                <GraduationCap className="h-7 w-7 text-[#7C6CF6]" />
              </div>
            </div>
          </section>

          {/* Subjects Grid */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-base font-extrabold">
                Subjects ({filteredSubjects.length})
              </h2>
              <span className="text-xs font-semibold text-slate-400">Tap for 5-tab study hub</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredSubjects.map((sub, idx) => {
                const style = PASTEL_CARDS[idx % PASTEL_CARDS.length];
                const lastUpd = sub.lastResearchedAt
                  ? new Date(sub.lastResearchedAt).toLocaleDateString("en-IN")
                  : "Recently";

                return (
                  <div
                    key={sub.id}
                    className={`rounded-[26px] ${style.bg} p-4 min-h-[178px] flex flex-col justify-between relative overflow-hidden`}
                  >
                    <FlowerLinesWatermark className={`w-24 h-24 absolute -bottom-3 -right-3 ${style.iconColor}`} />

                    <div className="relative z-10">
                      <div className="flex items-center justify-between mb-2.5 gap-2">
                        <span className="rounded-full bg-white/85 dark:bg-slate-900/70 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                          {sub.refreshCadence === "weekly" ? "Weekly Live" : "Monthly"}
                        </span>
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-white/80 dark:bg-slate-900/70 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {sub.importantTopicCount}
                        </span>
                      </div>

                      <Link href={`/courses/${sub.id}?track=${activeTrackSlug}`}>
                        <h3 className="font-extrabold text-sm leading-snug mb-1 hover:underline">
                          {sub.name}
                        </h3>
                      </Link>
                      <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {sub.topicCount} Topics • {sub.questionCount} Qs
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">Last updated: {lastUpd}</p>
                    </div>

                    <div className="relative z-10 mt-3 flex items-center justify-between gap-2">
                      <Link
                        href={`/courses/${sub.id}?track=${activeTrackSlug}`}
                        className="inline-flex h-8 items-center gap-1 rounded-full bg-white/85 dark:bg-slate-900/80 px-3 text-[11px] font-bold"
                      >
                        Open Subject <ArrowRight className="h-3 w-3" />
                      </Link>
                      {data.isAdmin && (
                        <button
                          type="button"
                          disabled={refreshingId === `sub-${sub.id}`}
                          onClick={() => triggerAdminRefresh({ subjectId: sub.id }, `sub-${sub.id}`)}
                          className="h-8 px-2.5 rounded-full bg-[#1C1C22] text-white text-[10px] font-bold inline-flex items-center gap-1"
                        >
                          <RefreshCw
                            className={`h-3 w-3 ${refreshingId === `sub-${sub.id}` ? "animate-spin" : ""}`}
                          />
                          Refresh
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default function CoursesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading courses...</div>}>
      <CoursesInner />
    </Suspense>
  );
}
