"use client";

import React from "react";
import Link from "next/link";
import { Check, Sparkles } from "lucide-react";

export default function PricingPage() {
  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-800 px-3 py-1 text-xs font-extrabold">
          <Sparkles className="h-3.5 w-3.5" /> 100% Free & Unlimited
        </span>
        <h1 className="text-2xl font-black">All SkillPrep Features Are Unlimited</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Every B.Com, B.Sc., and CMA student gets full access with zero daily limits or paywalls.
        </p>
        <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200 pt-1">
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-600" /> Unlimited timed mock test attempts & full exam-day mode
          </li>
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-600" /> Unlimited AI Doubt Solver, notes & SM-2 flashcards
          </li>
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-600" /> Full 20-level Candy-Crush study worlds & challenges
          </li>
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-600" /> Personalized planner, tasks, reminders & certificates
          </li>
        </ul>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/tests"
            className="h-11 px-5 rounded-2xl bg-[#7C6CF6] text-white text-sm font-extrabold inline-flex items-center"
          >
            Start Unlimited Mock Test →
          </Link>
          <Link
            href="/dashboard"
            className="h-11 px-5 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-bold inline-flex items-center"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
