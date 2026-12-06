"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Calculator, Check, FlaskConical, ShieldCheck, Sparkles } from "lucide-react";
import { AVATARS } from "@/components/ui/AvatarBadge";

interface SubjectOption {
  id: number;
  trackId: number;
  semester: number;
  name: string;
}

interface TrackOption {
  id: number;
  slug: "bcom" | "bsc" | "cma";
  name: string;
}

const COURSE_CARDS: Array<{
  slug: "bcom" | "bsc" | "cma";
  title: string;
  subtitle: string;
  countLabel: string;
  accentCls: string;
  ringCls: string;
  icon: typeof Calculator;
}> = [
  {
    slug: "bcom",
    title: "B.Com",
    subtitle: "Financial Accounting, GST, Income Tax, Law, Management & Business Analytics",
    countLabel: "22 Core Subjects",
    accentCls: "bg-blue-600 text-white",
    ringCls: "border-blue-500 bg-blue-50/70 dark:bg-blue-950/30",
    icon: Calculator,
  },
  {
    slug: "bsc",
    title: "B.Sc.",
    subtitle: "Physics, Chemistry, Math, Biology, Data Science, AI, CS & Agriculture",
    countLabel: "18 Core Subjects • Pick Semester",
    accentCls: "bg-emerald-600 text-white",
    ringCls: "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30",
    icon: FlaskConical,
  },
  {
    slug: "cma",
    title: "CMA (ICMAI)",
    subtitle: "ICMAI Foundation, Intermediate & Final — 22 Cost, Tax & Audit Papers",
    countLabel: "22 Papers • Pick Level",
    accentCls: "bg-[#7C6CF6] text-white",
    ringCls: "border-[#7C6CF6] bg-violet-50/70 dark:bg-violet-950/30",
    icon: ShieldCheck,
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [tracks, setTracks] = useState<TrackOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [trackSlug, setTrackSlug] = useState<"bcom" | "bsc" | "cma">("bcom");
  const [semester, setSemester] = useState(1);
  const [subjectIds, setSubjectIds] = useState<number[]>([]);
  const [examDate, setExamDate] = useState("");
  const [nickname, setNickname] = useState("");
  const [avatarId, setAvatarId] = useState<string>("owl");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) setTimezone(detected);
    } catch {
      // default Asia/Kolkata
    }

    fetch("/api/onboarding")
      .then((r) => r.json())
      .then((data) => {
        setTracks(data.tracks || []);
        setSubjects(data.subjects || []);
      });
  }, []);

  const currentTrack = tracks.find((t) => t.slug === trackSlug);
  const trackSubjects = subjects.filter((s) => !currentTrack || s.trackId === currentTrack.id);

  useEffect(() => {
    if (trackSubjects.length > 0) {
      setSubjectIds(trackSubjects.map((s) => s.id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackSlug, subjects.length]);

  async function finishOnboarding() {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackSlug,
          semester,
          subjectIds,
          examDate,
          nickname: nickname.trim() || `scholar_${Math.floor(100 + Math.random() * 899)}`,
          avatarId,
          timezone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save profile");
        setStep(2);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[#F6F6FA] dark:bg-slate-950 px-4 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:py-10 flex items-start sm:items-center justify-center">
      <div className="w-full max-w-3xl space-y-6">
        {/* Step Indicator */}
        <div className="flex items-center justify-between text-xs font-extrabold text-slate-500 px-1">
          <span>Step {step} of 3</span>
          <div className="flex gap-1.5">
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                className={`h-2 rounded-full transition-all ${
                  n <= step ? "w-8 bg-[#7C6CF6]" : "w-3 bg-slate-200 dark:bg-slate-800"
                }`}
              />
            ))}
          </div>
        </div>

        {/* STEP 1: FULL-SCREEN CHOOSE YOUR COURSE */}
        {step === 1 && (
          <section className="rounded-[30px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xl space-y-6">
            <div className="text-center space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-3 py-1 text-xs font-extrabold">
                <BookOpen className="h-3.5 w-3.5" /> Strict Course Isolation
              </span>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                Choose your course
              </h1>
              <p className="text-sm text-slate-500 max-w-lg mx-auto">
                Your entire SkillPrep workspace — subjects, mock tests, games, flashcards, and AI
                coach — locks exclusively to the course you pick. You can switch anytime in Settings.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {COURSE_CARDS.map((c) => {
                const Icon = c.icon;
                const selected = trackSlug === c.slug;
                return (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => setTrackSlug(c.slug)}
                    className={`rounded-[26px] border-2 p-5 text-left transition flex flex-col justify-between gap-4 ${
                      selected
                        ? `${c.ringCls} shadow-lg scale-[1.01]`
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span
                          className={`h-12 w-12 rounded-2xl inline-flex items-center justify-center ${c.accentCls}`}
                        >
                          <Icon className="h-6 w-6" />
                        </span>
                        {selected && (
                          <span className="h-6 w-6 rounded-full bg-slate-900 text-white inline-flex items-center justify-center">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>
                      <div>
                        <h2 className="text-xl font-black">{c.title}</h2>
                        <p className="text-xs font-bold text-slate-500 mt-0.5">{c.countLabel}</p>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {c.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Optional Level / Semester for B.Sc. and CMA (and Semester for B.Com) */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2.5">
              <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block">
                {trackSlug === "cma"
                  ? "Optional ICMAI Stage / Level"
                  : trackSlug === "bsc"
                    ? "Optional B.Sc. Semester"
                    : "Optional B.Com Semester"}
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {trackSlug === "cma"
                  ? [
                      { sem: 1, label: "Foundation" },
                      { sem: 2, label: "Inter Gp 1" },
                      { sem: 3, label: "Inter Gp 2" },
                      { sem: 4, label: "Final Gp 3" },
                      { sem: 5, label: "Final Gp 4" },
                      { sem: 6, label: "All Levels" },
                    ].map((lvl) => (
                      <button
                        key={lvl.sem}
                        type="button"
                        onClick={() => setSemester(lvl.sem)}
                        className={`h-9 rounded-xl text-xs font-bold border ${
                          semester === lvl.sem
                            ? "bg-[#7C6CF6] text-white border-[#7C6CF6]"
                            : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        {lvl.label}
                      </button>
                    ))
                  : [1, 2, 3, 4, 5, 6].map((sem) => (
                      <button
                        key={sem}
                        type="button"
                        onClick={() => setSemester(sem)}
                        className={`h-9 rounded-xl text-xs font-bold border ${
                          semester === sem
                            ? "bg-[#7C6CF6] text-white border-[#7C6CF6]"
                            : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        Sem {sem}
                      </button>
                    ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full h-12 rounded-2xl bg-[#1C1C22] hover:bg-black text-white text-sm font-extrabold"
            >
              Continue with {trackSlug.toUpperCase()} →
            </button>
          </section>
        )}

        {/* STEP 2: PROFILE & EXAM DATE */}
        {step === 2 && (
          <section className="rounded-[30px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xl space-y-5">
            <div>
              <h1 className="text-xl font-black">Personalize Your {trackSlug.toUpperCase()} Profile</h1>
              <p className="text-xs text-slate-500 mt-1">
                Used for your study planner countdown, reminders ({timezone}), and course leaderboard.
              </p>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 text-rose-700 p-3 text-xs font-bold">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold block mb-1">Leaderboard Nickname</label>
                <input
                  type="text"
                  placeholder="e.g. ledger_ace_26"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className="w-full h-11 rounded-2xl border border-slate-200 dark:border-slate-700 bg-transparent px-3.5 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">Target Exam Date (optional)</label>
                <input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="w-full h-11 rounded-2xl border border-slate-200 dark:border-slate-700 bg-transparent px-3.5 text-sm font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold block mb-2">Pick Your Avatar</label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {AVATARS.map((av) => (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setAvatarId(av.id)}
                    className={`rounded-2xl border-2 p-2.5 text-center transition ${
                      avatarId === av.id
                        ? "border-[#7C6CF6] bg-[#EFEAFE]/70"
                        : "border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <div className="text-2xl">{av.emoji}</div>
                    <div className="text-[11px] font-bold mt-1">{av.label}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="h-12 px-5 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-bold"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="flex-1 h-12 rounded-2xl bg-[#7C6CF6] text-white text-sm font-extrabold"
              >
                Next: Quick 30-Sec Tour →
              </button>
            </div>
          </section>
        )}

        {/* STEP 3: INTERACTIVE 3-STEP ONBOARDING TOUR */}
        {step === 3 && (
          <section className="rounded-[30px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xl space-y-6">
            <div className="text-center space-y-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-3 py-1 text-xs font-extrabold">
                <Sparkles className="h-3.5 w-3.5" /> Your {trackSlug.toUpperCase()} Prep Superpowers
              </span>
              <h1 className="text-2xl font-black">Everything Ready in One Mobile App</h1>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-left">
              <div className="rounded-2xl bg-[#EFEAFE] dark:bg-violet-950/40 p-4 space-y-1.5">
                <p className="text-xs font-black text-[#5B4CE0]">1. Smart Planner & Tasks</p>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  Set per-subject exam dates to auto-build daily study tasks with Asia/Kolkata reminders
                  and automatic rescheduling.
                </p>
              </div>
              <div className="rounded-2xl bg-[#E4F3EC] dark:bg-emerald-950/40 p-4 space-y-1.5">
                <p className="text-xs font-black text-emerald-700 dark:text-emerald-300">
                  2. SM-2 Flashcards & AI Doubt
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  Wrong answers and bookmarks turn into spaced-repetition flashcards. Ask doubts with
                  text or photos and save straight to notes.
                </p>
              </div>
              <div className="rounded-2xl bg-[#FCEBF1] dark:bg-rose-950/40 p-4 space-y-1.5">
                <p className="text-xs font-black text-rose-700 dark:text-rose-300">
                  3. Level-Map Game Worlds
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  Climb 20 levels per subject world, battle mini-bosses, earn 3 stars & coins, and
                  challenge friends on course leaderboards.
                </p>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="h-12 px-5 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-bold"
              >
                ← Back
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={finishOnboarding}
                className="flex-1 h-12 rounded-2xl bg-[#FF6B2C] hover:bg-[#ea581c] text-white text-sm font-extrabold shadow-lg shadow-orange-500/25"
              >
                {saving ? "Setting up your course..." : `Enter ${trackSlug.toUpperCase()} Dashboard →`}
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
