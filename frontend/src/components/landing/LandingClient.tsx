"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Sparkles, Flame, ShieldCheck, Sun, Moon } from "lucide-react";
import { useTheme } from "@/components/ui/ThemeProvider";

export function LandingClient() {
  const router = useRouter();
  const { resolvedDark, setTheme } = useTheme();
  const [selectedTrack, setSelectedTrack] = useState<"bcom" | "bsc" | "cma">("bcom");
  const [courseInfo, setCourseInfo] = useState<{
    subjectCount: number;
    totalTopics: number;
    totalQuestions: number;
    subjects: Array<{ id: number; name: string; topicCount: number; questionCount: number; importantTopicCount: number }>;
  } | null>(null);
  const [startingGuest, setStartingGuest] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);

  React.useEffect(() => {
    fetch(`/api/courses?track=${selectedTrack}`)
      .then((r) => r.json())
      .then((d) => setCourseInfo(d))
      .catch(() => {});
  }, [selectedTrack]);

  async function startGuestSampleTest(track: "bcom" | "bsc" | "cma") {
    setStartingGuest(true);
    setGuestError(null);
    try {
      const res = await fetch("/api/tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackSlug: track,
          questionCount: 5,
          durationMinutes: 5,
          isGuestSample: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requiresSignup) {
          router.push(`/signup?track=${track}&reason=guest_limit`);
          return;
        }
        setGuestError(data.error || "Could not start sample test");
        return;
      }
      router.push(`/tests/${data.attemptId}`);
    } catch {
      setGuestError("Network error while starting sample test.");
    } finally {
      setStartingGuest(false);
    }
  }

  return (
    <div data-track={selectedTrack} className="min-h-[100dvh] flex flex-col overflow-x-clip bg-[#F6F6FA] dark:bg-slate-950">
      <header className="sticky top-0 z-20 bg-[#F6F6FA]/90 dark:bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-2 font-extrabold text-lg">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#7C6CF6] text-white font-black">
              S
            </span>
            <span>SkillPrep</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme(resolvedDark ? "light" : "dark")}
              aria-label="Toggle theme"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800"
            >
              {resolvedDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold hover:bg-white dark:hover:bg-slate-800"
            >
              Log in
            </Link>
            <Link
              href={`/signup?track=${selectedTrack}`}
              className="inline-flex h-10 items-center rounded-full bg-[#7C6CF6] hover:bg-[#6A5AE0] px-4 text-sm font-bold text-white"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-10">
        <div className="max-w-xl mx-auto text-center mb-7">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFEAFE] dark:bg-violet-950/50 px-3.5 py-1 text-xs font-bold text-[#5B4CE0] dark:text-violet-300 mb-3">
            <Sparkles className="h-3.5 w-3.5" />
            Built for Indian BCom, BSc & CMA (ICMAI) Students
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight mb-2">
            Start Your Journey
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Mobile-first daily concepts, live exam & tax updates, timed mock tests, and Topper Mentor
            practice.
          </p>
        </div>

        {/* 3 Pastel Course Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-7">
          <button
            type="button"
            onClick={() => setSelectedTrack("bcom")}
            className={`text-left rounded-[26px] p-5 transition-all relative overflow-hidden ${
              selectedTrack === "bcom"
                ? "bg-[#E7EEFF] dark:bg-blue-950/40 ring-2 ring-blue-600 shadow-sm"
                : "bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800"
            }`}
          >
            <span className="inline-block rounded-full bg-blue-600 text-white px-3 py-1 text-xs font-bold mb-3">
              BCom
            </span>
            <h2 className="text-lg font-extrabold mb-1">I&apos;m a BCom student</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Financial Accounting, GST, Corporate Law, Tally & Excel skills.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setSelectedTrack("bsc")}
            className={`text-left rounded-[26px] p-5 transition-all relative overflow-hidden ${
              selectedTrack === "bsc"
                ? "bg-[#E5F4EC] dark:bg-green-950/40 ring-2 ring-green-600 shadow-sm"
                : "bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800"
            }`}
          >
            <span className="inline-block rounded-full bg-green-600 text-white px-3 py-1 text-xs font-bold mb-3">
              BSc
            </span>
            <h2 className="text-lg font-extrabold mb-1">I&apos;m a BSc student</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Physics, Chemistry, Maths, Python/Data skills & IIT JAM prep.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setSelectedTrack("cma")}
            className={`text-left rounded-[26px] p-5 transition-all relative overflow-hidden ${
              selectedTrack === "cma"
                ? "bg-[#EFEAFE] dark:bg-violet-950/50 ring-2 ring-[#7C6CF6] shadow-sm"
                : "bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800"
            }`}
          >
            <span className="inline-block rounded-full bg-[#7C6CF6] text-white px-3 py-1 text-xs font-bold mb-3">
              CMA (ICMAI)
            </span>
            <h2 className="text-lg font-extrabold mb-1">I&apos;m a CMA student</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Foundation, Inter & Final — Costing, GST, Income Tax & Cost Audit.
            </p>
          </button>
        </div>

        {/* Immediate Subject Count & Preview for Chosen Course */}
        {courseInfo && (
          <div className="rounded-[26px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 mb-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="font-extrabold text-sm sm:text-base">
                {selectedTrack.toUpperCase()} has {courseInfo.subjectCount} Subjects •{" "}
                {courseInfo.totalTopics} Topics • {courseInfo.totalQuestions} Questions
              </h3>
              <span className="text-xs font-bold text-[#5B4CE0]">
                ★ Important topics marked inside
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {courseInfo.subjects.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl bg-[#F6F6FA] dark:bg-slate-800 p-3.5 flex items-center justify-between"
                >
                  <div>
                    <p className="font-bold text-sm">{s.name}</p>
                    <p className="text-xs text-slate-500">
                      {s.topicCount} Topics • ★ {s.importantTopicCount} Important • {s.questionCount} Qs
                    </p>
                  </div>
                  <Link
                    href={`/signup?track=${selectedTrack}`}
                    className="h-8 px-3 rounded-full bg-white dark:bg-slate-900 text-xs font-bold inline-flex items-center"
                  >
                    Explore →
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Hero Trial Card */}
        <div className="rounded-[28px] bg-[#EFEAFE] dark:bg-slate-900 border border-violet-200/60 dark:border-slate-800 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div>
            <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#5B4CE0] dark:text-violet-300 mb-1">
              <Flame className="h-3.5 w-3.5" /> Free Guest Trial
            </span>
            <h3 className="text-xl font-extrabold">
              Try a 5-min {selectedTrack.toUpperCase()} Sample Mock Test
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Instant Topper Tips, worked solutions, and save your result on signup.
            </p>
            {guestError && <p className="text-xs font-semibold text-red-600 mt-2">{guestError}</p>}
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              disabled={startingGuest}
              onClick={() => startGuestSampleTest(selectedTrack)}
              className="h-12 px-5 rounded-full bg-[#7C6CF6] hover:bg-[#6A5AE0] text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm"
            >
              {startingGuest ? "Starting..." : "Try Sample Test"}
              <ArrowUpRight className="h-4 w-4" />
            </button>
            <Link
              href={`/signup?track=${selectedTrack}`}
              className="h-12 px-5 rounded-full bg-white dark:bg-slate-800 text-sm font-bold inline-flex items-center justify-center border border-slate-200/80 dark:border-slate-700"
            >
              Create Account
            </Link>
          </div>
        </div>
      </main>

      <footer className="py-5 px-4 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-5xl flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-green-600" />
            Official syllabus sources only • DPDP privacy aligned
          </span>
          <div className="flex gap-4">
            <Link href="/privacy" className="underline">Privacy</Link>
            <Link href="/for-colleges" className="underline">For Colleges</Link>
            <Link href="/login" className="underline">Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
