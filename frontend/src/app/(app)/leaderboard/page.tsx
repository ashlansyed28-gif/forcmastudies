"use client";

import React, { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { AvatarBadge } from "@/components/ui/AvatarBadge";

interface Entry {
  rank: number;
  isMe: boolean;
  nickname: string;
  avatarId: string;
  trackSlug: string;
  weeklyXp: number;
}

export default function LeaderboardPage() {
  const [optedIn, setOptedIn] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/leaderboard");
    const data = await res.json();
    setOptedIn(Boolean(data.optedIn));
    setEntries(data.entries || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleOptIn() {
    await fetch("/api/leaderboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ optIn: !optedIn }),
    });
    load();
  }

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Trophy className="h-6 w-6 text-amber-500" />
            Weekly XP Leaderboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Opt-in only. Uses public nicknames and avatars—never real names or emails.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleOptIn}
          className={`h-10 px-4 rounded-xl text-xs font-bold ${
            optedIn
              ? "bg-green-600 text-white"
              : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          }`}
        >
          {optedIn ? "Opted In ✓" : "Join Leaderboard"}
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading rankings...</p>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-500">
          No students have opted in this week yet. Tap &ldquo;Join Leaderboard&rdquo; to take #1!
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {entries.map((e) => (
            <div
              key={`${e.rank}-${e.nickname}`}
              className={`flex items-center justify-between p-4 ${
                e.isMe ? "bg-blue-50/70 dark:bg-blue-950/30" : ""
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="w-6 text-sm font-black text-slate-500">#{e.rank}</span>
                <AvatarBadge avatarId={e.avatarId} size="sm" />
                <div>
                  <p className="text-sm font-bold">
                    @{e.nickname} {e.isMe && "(You)"}
                  </p>
                  <p className="text-[11px] uppercase text-slate-500">{e.trackSlug}</p>
                </div>
              </div>
              <span className="text-sm font-extrabold">{e.weeklyXp} XP</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
