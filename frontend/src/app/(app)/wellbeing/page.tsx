"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { HeartHandshake, Trash2, ShieldAlert, Wind, PhoneCall, AlertCircle } from "lucide-react";

interface CheckinItem {
  id: number;
  moodLevel: number;
  noteText: string | null;
  aiResponse: string | null;
  flaggedCrisis: boolean;
  createdAt: string;
}

const MOODS = [
  { level: 1, emoji: "😞", label: "Heavy" },
  { level: 2, emoji: "😟", label: "Stressed" },
  { level: 3, emoji: "😐", label: "Okay" },
  { level: 4, emoji: "🙂", label: "Good" },
  { level: 5, emoji: "😄", label: "Energized" },
];

export default function WellbeingPage() {
  const [consentGiven, setConsentGiven] = useState(false);
  const [checkins, setCheckins] = useState<CheckinItem[]>([]);
  const [moodLevel, setMoodLevel] = useState(3);
  const [noteText, setNoteText] = useState("");
  const [adjustPlan, setAdjustPlan] = useState(true);
  const [crisisFlagged, setCrisisFlagged] = useState(false);
  const [planLightened, setPlanLightened] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [breathingActive, setBreathingActive] = useState(false);
  const [breathPhase, setBreathPhase] = useState("Inhale slowly (4s)");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/wellbeing");
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not load wellbeing space.");
        return;
      }
      setConsentGiven(Boolean(data.consentGiven));
      setCheckins(data.checkins || []);
    } catch {
      setErrorMsg("Network error loading wellbeing space.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!breathingActive) return;
    const phases = [
      "Inhale slowly (4s)",
      "Hold gently (4s)",
      "Exhale smoothly (4s)",
      "Rest & pause (4s)",
    ];
    let idx = 0;
    setBreathPhase(phases[0]);
    const id = setInterval(() => {
      idx = (idx + 1) % phases.length;
      setBreathPhase(phases[idx]);
    }, 4000);
    return () => clearInterval(id);
  }, [breathingActive]);

  async function grantConsent() {
    setSavingConsent(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/wellbeing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "consent", consent: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not enable wellbeing check-ins.");
        return;
      }
      setConsentGiven(Boolean(data.consentGiven));
    } catch {
      setErrorMsg("Network error saving consent.");
    } finally {
      setSavingConsent(false);
    }
  }

  async function submitCheckin(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setCrisisFlagged(false);
    setPlanLightened(false);
    try {
      const res = await fetch("/api/wellbeing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "checkin",
          moodLevel,
          noteText,
          adjustPlanIfStressed: adjustPlan,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not save check-in.");
        return;
      }
      if (data.checkin) {
        setCheckins((prev) => [data.checkin, ...prev]);
        setNoteText("");
      }
      if (data.crisisFlagged) setCrisisFlagged(true);
      if (data.planLightened) setPlanLightened(true);
    } catch {
      setErrorMsg("Network error saving mood check-in.");
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteAllMoodData() {
    if (!confirm("Permanently delete all your mood check-ins and withdraw consent?")) return;
    setErrorMsg(null);
    try {
      const res = await fetch("/api/wellbeing", { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setErrorMsg(d.error || "Could not delete mood data.");
        return;
      }
      setCheckins([]);
      setConsentGiven(false);
      setCrisisFlagged(false);
    } catch {
      setErrorMsg("Network error deleting mood data.");
    }
  }

  if (loading) {
    return (
      <div className="max-w-md md:max-w-2xl mx-auto space-y-4 animate-pulse">
        <div className="h-10 w-56 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-48 rounded-3xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  return (
    <div className="max-w-md md:max-w-2xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <HeartHandshake className="h-6 w-6 text-teal-600 shrink-0" />
            <span>How Are You Feeling?</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Private, opt-in check-in. Your mood data is never shown to other users, never used for
            ads, and never shared.
          </p>
        </div>

        {checkins.length > 0 && (
          <button
            type="button"
            onClick={deleteAllMoodData}
            className="h-10 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900 text-xs font-semibold text-red-600 self-start shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete All Data
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-900 p-3.5 text-xs font-bold text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!consentGiven ? (
        <section className="rounded-[26px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4 shadow-xs">
          <h2 className="text-lg font-extrabold">Opt-In Consent for Wellbeing Check-ins</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            SkillPrep&apos;s check-in acts as a supportive study companion—never a therapist or
            medical service. It guides box breathing, adjusts today&apos;s study plan when exams feel
            heavy, and keeps every entry strictly private.
          </p>
          <button
            type="button"
            disabled={savingConsent}
            onClick={grantConsent}
            className="w-full sm:w-auto h-11 px-5 rounded-2xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-bold"
          >
            {savingConsent ? "Enabling..." : "I Agree — Enable Wellbeing Check-ins"}
          </button>
        </section>
      ) : (
        <>
          {crisisFlagged && (
            <section className="rounded-2xl border-2 border-red-500 bg-red-50 dark:bg-red-950/40 p-5 space-y-3">
              <h2 className="text-base font-extrabold text-red-800 dark:text-red-200 flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 shrink-0" />
                You don&apos;t have to carry this alone
              </h2>
              <p className="text-sm text-red-900 dark:text-red-100 leading-relaxed">
                Please talk to someone you trust right now—a family member, friend, or teacher. You
                can also call India&apos;s free 24/7 confidential helpline{" "}
                <strong>Tele-MANAS</strong>:
              </p>
              <a
                href="tel:14416"
                className="inline-flex h-11 px-5 items-center gap-2 rounded-xl bg-red-600 text-white font-bold text-sm"
              >
                <PhoneCall className="h-4 w-4" />
                Call Tele-MANAS 14416
              </a>
            </section>
          )}

          {/* Check-in Form (Mobile-safe responsive mood cards) */}
          <form
            onSubmit={submitCheckin}
            className="rounded-[26px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs"
          >
            <span className="block text-sm font-extrabold">How is your energy today?</span>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {MOODS.map((m) => (
                <button
                  key={m.level}
                  type="button"
                  onClick={() => setMoodLevel(m.level)}
                  className={`rounded-2xl border-2 py-2.5 px-2 flex flex-col items-center gap-1 text-xs transition ${
                    moodLevel === m.level
                      ? "border-teal-600 bg-teal-50 dark:bg-teal-950/40 font-extrabold shadow-xs"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <span className="text-2xl">{m.emoji}</span>
                  <span className="truncate max-w-full">{m.label}</span>
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Optional: share what's on your mind about exams or workload..."
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-sm"
            />

            <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={adjustPlan}
                onChange={(e) => setAdjustPlan(e.target.checked)}
                className="mt-0.5"
              />
              <span>If I&apos;m feeling Heavy or Stressed, lighten today&apos;s study plan automatically</span>
            </label>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setBreathingActive((b) => !b)}
                className={`h-11 px-4 inline-flex items-center justify-center gap-2 rounded-2xl border text-xs font-bold ${
                  breathingActive
                    ? "border-teal-500 bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-200"
                    : "border-slate-200 dark:border-slate-700"
                }`}
              >
                <Wind className="h-4 w-4 text-teal-600 shrink-0" />
                <span>{breathingActive ? breathPhase : "1-Min Box Breathing"}</span>
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="h-11 px-5 rounded-2xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-bold"
              >
                {submitting ? "Saving..." : "Save Check-in"}
              </button>
            </div>
          </form>

          {planLightened && (
            <div className="rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 p-3.5 text-sm">
              We&apos;ve switched your{" "}
              <Link href="/study-plan" className="underline font-bold">
                Study Plan
              </Link>{" "}
              to a lighter stress-friendly day.
            </div>
          )}

          {/* Recent private check-ins */}
          <div className="space-y-3">
            {checkins.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
              >
                <div className="flex justify-between text-xs text-slate-500">
                  <span className="font-bold">
                    {MOODS.find((m) => m.level === c.moodLevel)?.emoji} Mood {c.moodLevel}/5
                  </span>
                  <span>{new Date(c.createdAt).toLocaleDateString("en-IN")}</span>
                </div>
                {c.noteText && (
                  <p className="text-sm italic text-slate-600 dark:text-slate-300">
                    &ldquo;{c.noteText}&rdquo;
                  </p>
                )}
                {c.aiResponse && (
                  <p className="text-sm whitespace-pre-wrap bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl leading-relaxed">
                    {c.aiResponse}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
