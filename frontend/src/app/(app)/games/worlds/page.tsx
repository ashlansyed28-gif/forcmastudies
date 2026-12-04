"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Coins,
  Crown,
  Gift,
  Heart,
  Lock,
  Sparkles,
  Star,
  Swords,
  Zap,
} from "lucide-react";
import { useCourse } from "@/components/providers/CourseProvider";

interface WorldCard {
  id: number;
  slug: string;
  title: string;
  description: string;
  themeGradient: string;
  orderIndex: number;
  unlockMinStars: number;
  skipXpCost: number;
  unlocked: boolean;
  earnedStars: number;
  maxStars: number;
  completedLevels: number;
  totalLevels: number;
  previousWorldTitle: string | null;
}

interface WalletState {
  lives: number;
  maxLives: number;
  nextLifeInSeconds: number;
  coins: number;
  boosters: { fiftyFifty: number; extraTime: number; skip: number; hint: number };
  canClaimDailyChest: boolean;
}

interface ChallengeInfo {
  token: string;
  challengerNickname: string;
  challengerScore: number;
  challengerStars: number;
  worldId: number;
  worldTitle: string;
  levelTitle: string;
}

function WorldsHubInner() {
  const { trackSlug } = useCourse();
  const params = useSearchParams();
  const challengeToken = params.get("challenge");

  const [worlds, setWorlds] = useState<WorldCard[]>([]);
  const [wallet, setWallet] = useState<WalletState | null>(null);
  const [totalXp, setTotalXp] = useState(0);
  const [totalStars, setTotalStars] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<ChallengeInfo | null>(null);
  const [leaders, setLeaders] = useState<
    Array<{ rank: number; nickname: string; weeklyXp: number; totalStars?: number }>
  >([]);

  const loadWorlds = useCallback(async () => {
    setLoading(true);
    try {
      const [wRes, lRes] = await Promise.all([fetch("/api/worlds"), fetch("/api/leaderboard")]);
      if (wRes.ok) {
        const d = await wRes.json();
        setWorlds(d.worlds || []);
        setWallet(d.wallet || null);
        setTotalXp(d.totalXp || 0);
        setTotalStars(d.totalCourseStars || 0);
      }
      if (lRes.ok) {
        const ld = await lRes.json();
        setLeaders((ld.entries || []).slice(0, 5));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorlds();
  }, [loadWorlds, trackSlug]);

  useEffect(() => {
    if (!challengeToken) return;
    fetch(`/api/games/challenge?token=${encodeURIComponent(challengeToken)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.token) setChallenge(d);
      })
      .catch(() => {});
  }, [challengeToken]);

  async function doAction(action: string, extra: Record<string, unknown> = {}) {
    setStatusMsg(null);
    const res = await fetch("/api/worlds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const d = await res.json();
    if (!res.ok) {
      setStatusMsg(d.error || "Action failed");
      return;
    }
    if (d.reward) {
      setStatusMsg(
        `Daily Chest Opened! +${d.reward.coins} Coins, +${d.reward.xp} XP & 1 Free Booster!`
      );
    } else if (action === "unlock_world_xp") {
      setStatusMsg("World unlocked early with XP!");
    } else {
      setStatusMsg("Wallet updated!");
    }
    await loadWorlds();
  }

  return (
    <div className="max-w-md md:max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Link
            href="/games"
            className="h-9 w-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 inline-flex items-center justify-center"
            aria-label="Back to Quiz Arena"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-extrabold flex items-center gap-2">
              <Crown className="h-5 w-5 text-[#FF6B2C]" />
              {trackSlug.toUpperCase()} Level Map Worlds
            </h1>
            <p className="text-xs text-slate-500">
              20 progressive levels per subject world with stars, bosses & boosters.
            </p>
          </div>
        </div>
      </div>

      {challenge && (
        <div className="rounded-3xl bg-gradient-to-r from-[#FF6B2C] to-[#7C6CF6] text-white p-4 flex flex-wrap items-center justify-between gap-3 shadow-md">
          <div>
            <p className="text-xs font-black uppercase flex items-center gap-1">
              <Swords className="h-4 w-4" /> Friend Challenge from {challenge.challengerNickname}!
            </p>
            <p className="text-sm font-extrabold mt-0.5">
              Beat {challenge.challengerScore} pts ({challenge.challengerStars}★) in{" "}
              {challenge.worldTitle} — {challenge.levelTitle}
            </p>
          </div>
          <Link
            href={`/games/world/${challenge.worldId}`}
            className="h-9 px-4 rounded-full bg-white text-[#5B4CE0] text-xs font-black inline-flex items-center"
          >
            Accept Duel →
          </Link>
        </div>
      )}

      {statusMsg && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <Sparkles className="h-4 w-4" /> {statusMsg}
        </div>
      )}

      {wallet && (
        <section className="rounded-[28px] bg-gradient-to-r from-[#7C6CF6] to-[#A695FB] p-4 text-white shadow-lg space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-white/20 px-3 py-1 inline-flex items-center gap-1">
                <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-200" />
                {wallet.lives}/{wallet.maxLives}
                {wallet.nextLifeInSeconds > 0 && (
                  <span className="ml-1 inline-flex items-center gap-0.5 opacity-90">
                    <Clock className="h-3 w-3" />
                    {Math.ceil(wallet.nextLifeInSeconds / 60)}m
                  </span>
                )}
              </span>
              <span className="rounded-full bg-white/20 px-3 py-1 inline-flex items-center gap-1">
                <Coins className="h-3.5 w-3.5 text-amber-300" /> {wallet.coins}
              </span>
              <span className="rounded-full bg-white/20 px-3 py-1 inline-flex items-center gap-1">
                <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-200" /> {totalStars}★
              </span>
              <span className="rounded-full bg-white/20 px-3 py-1 inline-flex items-center gap-1">
                <Zap className="h-3.5 w-3.5 text-amber-300" /> {totalXp} XP
              </span>
            </div>

            {wallet.canClaimDailyChest ? (
              <button
                type="button"
                onClick={() => doAction("claim_daily_chest")}
                className="h-8 px-3.5 rounded-full bg-[#FF6B2C] hover:bg-[#ea581c] text-white text-xs font-black inline-flex items-center gap-1 shadow animate-bounce"
              >
                <Gift className="h-3.5 w-3.5" /> Open Daily Chest
              </button>
            ) : (
              <span className="rounded-full bg-white/15 px-3 py-1 text-[11px]">
                Daily Chest Claimed ✓
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/20 text-[11px]">
            <div className="flex flex-wrap gap-1.5 font-bold">
              <button
                type="button"
                onClick={() => doAction("buy_booster", { booster: "fiftyFifty" })}
                className="rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-1"
              >
                50/50: {wallet.boosters.fiftyFifty} (+30🪙)
              </button>
              <button
                type="button"
                onClick={() => doAction("buy_booster", { booster: "extraTime" })}
                className="rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-1"
              >
                +15s: {wallet.boosters.extraTime} (+25🪙)
              </button>
              <button
                type="button"
                onClick={() => doAction("buy_booster", { booster: "hint" })}
                className="rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-1"
              >
                Hint: {wallet.boosters.hint} (+20🪙)
              </button>
              <button
                type="button"
                onClick={() => doAction("buy_booster", { booster: "skip" })}
                className="rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-1"
              >
                Skip: {wallet.boosters.skip} (+40🪙)
              </button>
            </div>

            {wallet.lives < wallet.maxLives && (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => doAction("refill_lives_coins")}
                  className="rounded-full bg-white text-[#5B4CE0] px-2.5 py-1 font-black"
                >
                  Refill (60🪙)
                </button>
                <button
                  type="button"
                  onClick={() => doAction("refill_lives_xp")}
                  className="rounded-full bg-white text-[#5B4CE0] px-2.5 py-1 font-black"
                >
                  Refill (50 XP)
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-44 rounded-3xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {worlds.map((w) => (
            <div
              key={w.id}
              className={`rounded-[26px] border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between gap-3 shadow-sm ${
                w.unlocked
                  ? `bg-gradient-to-br ${w.themeGradient} text-slate-900`
                  : "bg-slate-100 dark:bg-slate-900 text-slate-500"
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className="rounded-full bg-white/85 px-2.5 py-0.5 text-slate-900">
                    World {w.orderIndex}
                  </span>
                  <span className="rounded-full bg-white/85 px-2.5 py-0.5 text-amber-700 inline-flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {w.earnedStars}/{w.maxStars}
                  </span>
                </div>
                <h2 className="text-lg font-black">{w.title}</h2>
                <p className="text-xs opacity-85 line-clamp-2">{w.description}</p>
                <p className="text-[11px] font-bold">
                  {w.completedLevels}/{w.totalLevels} Levels Completed
                </p>
              </div>

              {w.unlocked ? (
                <Link
                  href={`/games/world/${w.id}`}
                  className="h-11 rounded-2xl bg-[#1C1C22] hover:bg-black text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                >
                  Open 20-Level Map <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold flex items-center gap-1">
                    <Lock className="h-3.5 w-3.5" />
                    Earn {w.unlockMinStars}★ in {w.previousWorldTitle || "previous world"}
                  </p>
                  <button
                    type="button"
                    onClick={() => doAction("unlock_world_xp", { worldId: w.id })}
                    className="w-full h-10 rounded-xl bg-[#7C6CF6] text-white text-xs font-extrabold"
                  >
                    Skip & Unlock Early ({w.skipXpCost} XP)
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {leaders.length > 0 && (
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span>Weekly {trackSlug.toUpperCase()} Champions</span>
            <Link href="/leaderboard" className="text-[#7C6CF6] hover:underline">
              Full Board →
            </Link>
          </div>
          <div className="space-y-1.5 text-xs">
            {leaders.map((l) => (
              <div key={l.rank} className="flex justify-between font-bold">
                <span>
                  #{l.rank} {l.nickname}
                </span>
                <span className="text-[#5B4CE0]">
                  {l.totalStars ?? 0}★ • {l.weeklyXp} XP
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function GameWorldsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading worlds...</p>}>
      <WorldsHubInner />
    </Suspense>
  );
}
