"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { HeartHandshake, Trash2, ShieldAlert, Wind, PhoneCall } from "lucide-react";

interface CheckinItem {
  id: number;
  moodLevel: number;
  noteText: string | null;
  aiResponse: string | null;
  flaggedCrisis: boolean;
  createdAt: string;
}

const MOODS = [
  { level: 1, emoji: "😞", label: "Overwhelmed" },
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
  const [breathingActive, setBreathingActive] = useState(false);
  const [breathPhase, setBreathPhase] = useState("Inhale slowly (4s)");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/wellbeing");
    const data = await res.json();
    setConsentGiven(Boolean(data.consentGiven));
    setCheckins(data.checkins || []);
    setLoading(false);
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
    await fetch("/api/wellbeing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "consent", consent: true }),
    });
    setConsentGiven(true);
  }

  async function submitCheckin(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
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
      if (data.checkin) {
        setCheckins((prev) => [data.checkin, ...prev]);
        setNoteText("");
      }
      if (data.crisisFlagged) setCrisisFlagged(true);
      if (data.planLightened) setPlanLightened(true);
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteAllMoodData() {
    if (!confirm("Permanently delete all your mood check-ins and withdraw consent?")) return;
    await fetch("/api/wellbeing", { method: "DELETE" });
    setCheckins([]);
    setConsentGiven(false);
    setCrisisFlagged(false);
  }

  if (loading) return <p className="text-sm text-slate-500">Loading wellbeing space...</p>;

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <HeartHandshake className="h-6 w-6 text-teal-600" />
            How Are You Feeling?
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Private, opt-in check-in. Your mood data is never shown to other users, never used for
            ads, and never shared.
          </p>
        </div>

        {checkins.length > 0 && (
          <button
            type="button"
            onClick={deleteAllMoodData}
            className="h-10 px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900 text-xs font-semibold text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete All Mood Data
          </button>
        )}
      </div>

      {/* Consent Gate */}
      {!consentGiven ? (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="text-lg font-bold">Opt-In Consent for Wellbeing Check-ins</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            SkillPrep&apos;s check-in acts as a supportive study companion—never a therapist or
            medical service. It suggests breathing breaks and can lighten your study plan when
            exams feel stressful. Your entries stay completely private and can be deleted in one tap
            at any time.
          </p>
          <button
            type="button"
            onClick={grantConsent}
            className="h-11 px-5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold"
          >
            I Agree — Enable Wellbeing Check-ins
          </button>
        </section>
      ) : (
        <>
          {/* Crisis Safety Card */}
          {crisisFlagged && (
            <section className="rounded-2xl border-2 border-red-500 bg-red-50 dark:bg-red-950/40 p-5 space-y-3">
              <h2 className="text-base font-extrabold text-red-800 dark:text-red-200 flex items-center gap-2">
                <ShieldAlert className="h-5 w-5" />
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
                Call Tele-MANAS 14416 (Verify local/current number)
              </a>
            </section>
          )}

          {/* Check-in Form */}
          <form
            onSubmit={submitCheckin}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <span className="block text-sm font-bold">How is your energy today?</span>
            <div className="grid grid-cols-5 gap-2">
              {MOODS.map((m) => (
                <button
                  key={m.level}
                  type="button"
                  onClick={() => setMoodLevel(m.level)}
                  className={`rounded-xl border-2 py-2.5 flex flex-col items-center gap-1 text-xs ${
                    moodLevel === m.level
                      ? "border-teal-600 bg-teal-50 dark:bg-teal-950/40 font-bold"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <span className="text-2xl">{m.emoji}</span>
                  <span>{m.label}</span>
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Optional: share what's on your mind about exams or workload..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-sm"
            />

            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={adjustPlan}
                onChange={(e) => setAdjustPlan(e.target.checked)}
              />
              If I&apos;m stressed (😞/😟), automatically lighten today&apos;s study plan
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setBreathingActive((b) => !b)}
                className="h-10 px-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                <Wind className="h-4 w-4 text-teal-600" />
                {breathingActive ? breathPhase : "1-Min Box Breathing"}
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="h-11 px-5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold"
              >
                {submitting ? "Checking in..." : "Save Check-in"}
              </button>
            </div>
          </form>

          {planLightened && (
            <div className="rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 p-3.5 text-sm">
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
                  <span>{MOODS.find((m) => m.level === c.moodLevel)?.emoji} Mood {c.moodLevel}/5</span>
                  <span>{new Date(c.createdAt).toLocaleDateString("en-IN")}</span>
                </div>
                {c.noteText && <p className="text-sm italic text-slate-600 dark:text-slate-300">&ldquo;{c.noteText}&rdquo;</p>}
                {c.aiResponse && (
                  <p className="text-sm whitespace-pre-wrap bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl">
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
