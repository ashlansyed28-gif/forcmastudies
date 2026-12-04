"use client";

import React from "react";
import Link from "next/link";
import { QuizGameArena } from "@/components/games/QuizGameArena";

export default function GamesPage() {
  return (
    <div className="py-2 sm:py-4 space-y-4">
      <QuizGameArena />
      <div className="text-center">
        <Link
          href="/games/worlds"
          className="inline-flex items-center gap-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-4 py-2 text-xs font-bold text-[#5B4CE0] shadow-xs hover:bg-[#EFEAFE]"
        >
          Open 20-Level Adventure Map Worlds →
        </Link>
      </div>
    </div>
  );
}
