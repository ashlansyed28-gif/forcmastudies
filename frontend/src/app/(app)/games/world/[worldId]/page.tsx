"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Crown, Heart, Lock, Play, Star, Swords, Coins } from "lucide-react";
import { LevelGamePlayer } from "@/components/games/LevelGamePlayer";

interface LevelNode {
  id: number;
  levelNumber: number;
  title: string;
  topicName: string;
  mode: string;
  isMiniBoss: boolean;
  isBoss: boolean;
  state: "locked" | "current" | "completed";
  unlocked: boolean;
  bestStars: number;
  bestScore: number;
  configJson: { timeLimitSec: number; targetScore: number };
}

interface WorldData {
  world: {
    id: number;
    title: string;
    description: string;
    themeGradient: string;
  };
  wallet: {
    lives: number;
    maxLives: number;
    nextLifeInSeconds: number;
    coins: number;
  };
  levels: LevelNode[];
}

export default function WorldLevelMapPage({
  params,
}: {
  params: Promise<{ worldId: string }>;
}) {
  const { worldId } = use(params);
  const [data, setData] = useState<WorldData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeLevelId, setActiveLevelId] = useState<number | null>(null);

  const loadWorld = useCallback(async () => {
    const res = await fetch(`/api/worlds/${worldId}`);
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Could not open world");
      return;
    }
    setData(json);
  }, [worldId]);

  useEffect(() => {
    loadWorld();
  }, [loadWorld]);

  if (error) {
    return (
      <div className="max-w-md mx-auto rounded-3xl bg-white p-6 text-center space-y-3">
        <p className="font-bold text-rose-600">{error}</p>
        <Link href="/games" className="text-xs font-extrabold text-[#7C6CF6] underline">
          Back to Course Worlds
        </Link>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-md mx-auto space-y-4 animate-pulse">
        <div className="h-24 rounded-3xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-80 rounded-3xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  if (activeLevelId) {
    const idx = data.levels.findIndex((l) => l.id === activeLevelId);
    const nextLvl = idx >= 0 && idx + 1 < data.levels.length ? data.levels[idx + 1] : null;
    return (
      <LevelGamePlayer
        levelId={activeLevelId}
        hasNextLevel={Boolean(nextLvl)}
        onExit={() => setActiveLevelId(null)}
        onNextLevel={() => {
          if (nextLvl) setActiveLevelId(nextLvl.id);
          else setActiveLevelId(null);
        }}
        onCompletedRefresh={loadWorld}
      />
    );
  }

  const totalStars = data.levels.reduce((s, l) => s + l.bestStars, 0);
  const currentIdx = data.levels.findIndex((l) => l.state === "current");
  const markerIdx = currentIdx >= 0 ? currentIdx : 0;

  return (
    <div className="max-w-md mx-auto space-y-4">
      {/* Candy-Crush World Header */}
      <div
        className={`rounded-[30px] bg-gradient-to-br ${data.world.themeGradient} p-5 text-slate-900 shadow-lg space-y-3`}
      >
        <div className="flex items-center justify-between">
          <Link
            href="/games"
            className="h-9 w-9 rounded-full bg-white text-slate-800 inline-flex items-center justify-center shadow"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex items-center gap-2 text-xs font-black">
            <span className="rounded-full bg-white px-2.5 py-1 inline-flex items-center gap-1 text-rose-600 shadow-xs">
              <Heart className="h-3.5 w-3.5 fill-rose-500" /> {data.wallet.lives}/{data.wallet.maxLives}
            </span>
            <span className="rounded-full bg-white px-2.5 py-1 inline-flex items-center gap-1 text-amber-600 shadow-xs">
              <Coins className="h-3.5 w-3.5" /> {data.wallet.coins}
            </span>
            <span className="rounded-full bg-white px-2.5 py-1 inline-flex items-center gap-1 text-[#5B4CE0] shadow-xs">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {totalStars}/{data.levels.length * 3}
            </span>
          </div>
        </div>
        <div>
          <h1 className="text-xl font-black">{data.world.title} World</h1>
          <p className="text-xs font-semibold text-slate-800/80 line-clamp-2">
            {data.world.description}
          </p>
        </div>
      </div>

      {/* Vertical Scrollable Winding S-Curve Level Map */}
      <div className="relative rounded-[32px] bg-gradient-to-b from-[#EAE5FF] via-[#F7F5FF] to-[#E2F4EA] dark:from-slate-900 dark:to-slate-950 border border-slate-200/70 dark:border-slate-800 p-5 shadow-md space-y-5 overflow-hidden">
        {data.levels.map((lvl, i) => {
          // Winding Candy Crush zigzag offsets (-64px left -> 0 -> +64px right -> 0)
          const wavePattern = [0, 56, 72, 40, -40, -72, -56, 0];
          const offsetX = wavePattern[i % wavePattern.length];
          const isPlayerHere = i === markerIdx;

          return (
            <div
              key={lvl.id}
              className="flex flex-col items-center relative"
              style={{ transform: `translateX(${offsetX}px)` }}
            >
              {/* Vertical Connector Path segment */}
              {i < data.levels.length - 1 && (
                <div className="w-1.5 h-8 bg-[#7C6CF6]/25 rounded-full -mb-1 order-2" />
              )}

              <div className="relative flex items-center gap-2 order-1">
                {isPlayerHere && (
                  <span className="rounded-full bg-[#FF6B2C] text-white px-2.5 py-0.5 text-[10px] font-black shadow animate-bounce">
                    YOU
                  </span>
                )}

                <button
                  type="button"
                  disabled={!lvl.unlocked}
                  onClick={() => lvl.unlocked && setActiveLevelId(lvl.id)}
                  className={`relative h-16 w-16 rounded-full border-4 flex flex-col items-center justify-center transition shadow-md ${
                    lvl.state === "locked"
                      ? "bg-slate-200 border-slate-300 text-slate-500 cursor-not-allowed"
                      : lvl.state === "current"
                        ? "bg-[#FF6B2C] border-white text-white animate-pulse scale-110"
                        : lvl.isBoss
                          ? "bg-violet-700 border-amber-300 text-white"
                          : "bg-[#7C6CF6] border-white text-white"
                  }`}
                >
                  {lvl.isBoss && (
                    <Crown className="h-4 w-4 text-amber-300 fill-amber-300 -mt-1" />
                  )}
                  {lvl.isMiniBoss && !lvl.isBoss && (
                    <Swords className="h-3.5 w-3.5 text-amber-200 -mt-0.5" />
                  )}
                  {lvl.state === "locked" ? (
                    <Lock className="h-4 w-4" />
                  ) : (
                    <span className="text-base font-black leading-none">{lvl.levelNumber}</span>
                  )}
                  <span className="text-[8px] font-bold uppercase tracking-tighter opacity-90">
                    {lvl.mode === "quick_quiz"
                      ? "Quiz"
                      : lvl.mode === "match_pair"
                        ? "Match"
                        : lvl.mode === "drag_sort"
                          ? "Sort"
                          : "Math"}
                  </span>
                </button>
              </div>

              {/* Stars under completed/unlocked node */}
              <div className="flex items-center gap-0.5 mt-1 order-1">
                {[1, 2, 3].map((st) => (
                  <Star
                    key={st}
                    className={`h-3.5 w-3.5 ${
                      st <= lvl.bestStars
                        ? "text-amber-400 fill-amber-400"
                        : "text-slate-300"
                    }`}
                  />
                ))}
              </div>
              <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300 max-w-[140px] truncate text-center order-1">
                {lvl.title}
              </p>
              {lvl.unlocked && lvl.state === "current" && (
                <button
                  type="button"
                  onClick={() => setActiveLevelId(lvl.id)}
                  className="mt-1 rounded-full bg-slate-900 text-white px-3 py-0.5 text-[10px] font-extrabold inline-flex items-center gap-1 order-1"
                >
                  <Play className="h-2.5 w-2.5 fill-white" /> Play
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
