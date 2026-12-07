"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Atom,
  Bookmark,
  BookOpen,
  Calculator,
  Check,
  ChevronRight,
  Clock,
  Compass,
  Cpu,
  Crown,
  Dna,
  FlaskConical,
  HelpCircle,
  Landmark,
  Lightbulb,
  Play,
  RotateCcw,
  Scale,
  Shuffle,
  SkipForward,
  Sparkles,
  Swords,
  TrendingUp,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { MAX_QUIZ_QUESTIONS, type QuizQuestionItem } from "@/lib/games/quiz-bank";
import { validateSessionQuestion } from "@/lib/no-repeat-engine";
import { runOneTimeClientProgressMigration } from "@/lib/client-progress-migration";

export interface QuizSubjectTile {
  id: number;
  slug: string;
  name: string;
  semester: number;
  questionCount: number;
  dbQuestionCount: number;
  questions: QuizQuestionItem[];
}

export interface QuizDeckSummary {
  slug: string;
  track: "bcom" | "bsc" | "cma";
  title: string;
  subtitle: string;
  topicSlug: string;
  iconKey: "sword" | "compass" | "calculator" | "atom" | "scales" | "cpu";
  playersCount: number;
  questionCount?: number;
  requestedCount?: number;
  summaryLabel?: string;
  shortfallReason?: string | null;
  questions: QuizQuestionItem[];
}

export interface QuizUserProfile {
  name: string;
  avatarId: string;
  trackSlug: string;
  xpTotal: number;
  rank: number;
  totalPlayers: number;
  dailyQuestionsDone: number;
  dailyTarget: number;
  dailyRoundsToday: number;
}

interface ActiveQuizSession {
  slug: string;
  title: string;
  topicSlug?: string;
  questions: QuizQuestionItem[];
}

interface AnswerReviewRow {
  question: QuizQuestionItem;
  selectedIndex: number | null;
  status: "correct" | "wrong" | "timeout" | "skipped";
  pointsAwarded: number;
}

interface QuizGameArenaProps {
  embeddedSubjectDeck?: ActiveQuizSession;
  embeddedUserProfile?: QuizUserProfile;
  initialBookmarkedIds?: number[];
  onRoundComplete?: (xpEarned: number) => void;
}

const QUESTION_TIME_SECONDS = 20;

function pickSubjectIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes("account") || lower.includes("finance") || lower.includes("cost") || lower.includes("math")) {
    return Calculator;
  }
  if (lower.includes("tax") || lower.includes("gst") || lower.includes("law") || lower.includes("audit") || lower.includes("governance")) {
    return Scale;
  }
  if (lower.includes("physics")) return Atom;
  if (lower.includes("chem")) return FlaskConical;
  if (lower.includes("bio") || lower.includes("botan") || lower.includes("zool") || lower.includes("genet") || lower.includes("micro") || lower.includes("nursing") || lower.includes("nutrit") || lower.includes("agri")) {
    return Dna;
  }
  if (lower.includes("computer") || lower.includes("data") || lower.includes("artificial") || lower.includes("information")) {
    return Cpu;
  }
  if (lower.includes("econom") || lower.includes("business") || lower.includes("market") || lower.includes("stat")) {
    return TrendingUp;
  }
  return BookOpen;
}

function renderDeckEmblem(iconKey: QuizDeckSummary["iconKey"]) {
  switch (iconKey) {
    case "sword":
      return <Swords className="h-12 w-12 text-[#5D4CE0]" strokeWidth={1.8} />;
    case "compass":
      return <Compass className="h-12 w-12 text-[#5D4CE0]" strokeWidth={1.8} />;
    case "calculator":
      return <Calculator className="h-12 w-12 text-[#5D4CE0]" strokeWidth={1.8} />;
    case "atom":
      return <Atom className="h-12 w-12 text-[#5D4CE0]" strokeWidth={1.8} />;
    case "scales":
      return <Scale className="h-12 w-12 text-[#5D4CE0]" strokeWidth={1.8} />;
    case "cpu":
      return <Cpu className="h-12 w-12 text-[#5D4CE0]" strokeWidth={1.8} />;
    default:
      return <Landmark className="h-12 w-12 text-[#5D4CE0]" strokeWidth={1.8} />;
  }
}

function formatAvatarInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || "SP";
}

function playFeedbackTone(kind: "correct" | "wrong" | "finish", muted: boolean) {
  if (muted || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    if (kind === "correct") {
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.start();
      osc.stop(ctx.currentTime + 0.23);
    } else if (kind === "wrong") {
      osc.frequency.setValueAtTime(240, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(160, ctx.currentTime + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.start();
      osc.stop(ctx.currentTime + 0.23);
    } else {
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    }
  } catch {
    // Audio playback optional
  }
}

export function QuizGameArena({
  embeddedSubjectDeck,
  embeddedUserProfile,
  initialBookmarkedIds = [],
  onRoundComplete,
}: QuizGameArenaProps) {
  const isEmbedded = Boolean(embeddedSubjectDeck);

  // Hub state
  const [loading, setLoading] = useState(!isEmbedded);
  const [trackFilter, setTrackFilter] = useState<"bcom" | "bsc" | "cma">("bcom");
  const [userProfile, setUserProfile] = useState<QuizUserProfile>(
    embeddedUserProfile || {
      name: "Scholar",
      avatarId: "owl",
      trackSlug: "bcom",
      xpTotal: 0,
      rank: 1,
      totalPlayers: 1,
      dailyQuestionsDone: 0,
      dailyTarget: MAX_QUIZ_QUESTIONS,
      dailyRoundsToday: 0,
    }
  );
  const [subjects, setSubjects] = useState<QuizSubjectTile[]>([]);
  const [decks, setDecks] = useState<QuizDeckSummary[]>([]);
  const [gameProgress, setGameProgress] = useState<{
    newCount: number;
    revisionCount: number;
    totalUniquePool: number;
  }>({ newCount: 0, revisionCount: 0, totalUniquePool: 0 });
  const [confirmResetGame, setConfirmResetGame] = useState(false);
  const [recentScores, setRecentScores] = useState<
    Array<{ id: number; gameSlug: string; score: number; xpEarned: number }>
  >([]);
  const [showAllSubjects, setShowAllSubjects] = useState(false);

  // Screen mode: hub -> play -> result
  const [screen, setScreen] = useState<"hub" | "play" | "result">(
    isEmbedded ? "play" : "hub"
  );
  const [muted, setMuted] = useState(false);

  // Active Quiz Gameplay State (strictly max 5 questions)
  const [activeQuiz, setActiveQuiz] = useState<ActiveQuizSession | null>(() =>
    embeddedSubjectDeck
      ? {
          ...embeddedSubjectDeck,
          questions: embeddedSubjectDeck.questions.slice(0, MAX_QUIZ_QUESTIONS),
        }
      : null
  );
  const [qIndex, setQIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_SECONDS);
  const [questionTimeCap, setQuestionTimeCap] = useState(QUESTION_TIME_SECONDS);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [answerState, setAnswerState] = useState<
    "idle" | "correct" | "wrong" | "timeout"
  >("idle");
  const [eliminatedIndices, setEliminatedIndices] = useState<number[]>([]);
  const [showHint, setShowHint] = useState(false);

  // Per-round Lifelines (1 use each per 5-question round)
  const [usedFiftyFifty, setUsedFiftyFifty] = useState(false);
  const [usedHint, setUsedHint] = useState(false);
  const [usedAddTime, setUsedAddTime] = useState(false);
  const [usedSkip, setUsedSkip] = useState(false);

  // Score & Review Tracking
  const [roundScore, setRoundScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [reviewRows, setReviewRows] = useState<AnswerReviewRow[]>([]);
  const [showReviewList, setShowReviewList] = useState(false);
  const [lastXpEarned, setLastXpEarned] = useState(0);
  const [submittingRound, setSubmittingRound] = useState(false);

  // Bookmark sync state
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<number>>(
    () => new Set(initialBookmarkedIds)
  );
  const [bookmarkFeedback, setBookmarkFeedback] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadHub = useCallback(
    async (chosenTrack?: "bcom" | "bsc" | "cma", customSeed?: string) => {
      if (isEmbedded) return;
      setLoading(true);
      try {
        const qp = new URLSearchParams();
        if (chosenTrack) qp.set("track", chosenTrack);
        qp.set("seed", customSeed || String(Date.now()));
        const res = await fetch(`/api/games?${qp.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.trackSlug === "bcom" || data.trackSlug === "bsc" || data.trackSlug === "cma") {
          setTrackFilter(data.trackSlug);
        }
        if (data.userProfile) setUserProfile(data.userProfile);
        if (data.gameProgress) setGameProgress(data.gameProgress);
        setSubjects(data.subjects || []);
        setDecks(data.decks || []);
        setRecentScores(data.scores || []);
        if (Array.isArray(data.bookmarkedQuestionIds)) {
          setBookmarkedIds(new Set(data.bookmarkedQuestionIds));
        }
      } finally {
        setLoading(false);
      }
    },
    [isEmbedded]
  );

  async function resetGameProgress() {
    await fetch("/api/question-progress?mode=game", { method: "DELETE" });
    setConfirmResetGame(false);
    await loadHub(trackFilter, String(Date.now()));
  }

  useEffect(() => {
    runOneTimeClientProgressMigration();
    loadHub();
  }, [loadHub]);

  // Countdown clock during active gameplay
  useEffect(() => {
    if (screen !== "play" || answerState !== "idle" || !activeQuiz) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [screen, answerState, activeQuiz, qIndex]);

  // Handle timer hitting 0 cleanly
  useEffect(() => {
    if (screen === "play" && answerState === "idle" && timeLeft === 0 && activeQuiz) {
      const currentQ = activeQuiz.questions[qIndex];
      if (!currentQ) return;
      setAnswerState("timeout");
      setCombo(0);
      playFeedbackTone("wrong", muted);
      setReviewRows((prev) => [
        ...prev,
        {
          question: currentQ,
          selectedIndex: null,
          status: "timeout",
          pointsAwarded: 0,
        },
      ]);
    }
  }, [timeLeft, screen, answerState, activeQuiz, qIndex, muted]);

  const startQuiz = useCallback((session: ActiveQuizSession) => {
    const validQuestions = (Array.isArray(session.questions) ? session.questions : []).filter(
      (q, idx) => {
        const check = validateSessionQuestion({
          id: typeof q.id === "number" && q.id > 0 ? q.id : idx + 1,
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
        });
        if (!check.valid) {
          console.warn("[QuizGameArena] Skipping malformed question", {
            id: q?.id,
            reason: check.reason,
          });
        }
        return check.valid;
      }
    );
    const cappedQuestions = validQuestions.slice(0, MAX_QUIZ_QUESTIONS);
    if (cappedQuestions.length === 0) return;

    setActiveQuiz({ ...session, questions: cappedQuestions });
    setQIndex(0);
    setTimeLeft(QUESTION_TIME_SECONDS);
    setQuestionTimeCap(QUESTION_TIME_SECONDS);
    setSelectedIdx(null);
    setAnswerState("idle");
    setEliminatedIndices([]);
    setShowHint(false);

    setUsedFiftyFifty(false);
    setUsedHint(false);
    setUsedAddTime(false);
    setUsedSkip(false);

    setRoundScore(0);
    setCorrectCount(0);
    setCombo(0);
    setBestCombo(0);
    setReviewRows([]);
    setShowReviewList(false);
    setLastXpEarned(0);
    setBookmarkFeedback(null);
    setScreen("play");
  }, []);

  const finishRound = useCallback(
    async (
      finalScore: number,
      finalCorrect: number,
      totalQ: number,
      quizMeta: ActiveQuizSession,
      finalRows?: AnswerReviewRow[]
    ) => {
      setSubmittingRound(true);
      playFeedbackTone("finish", muted);
      setScreen("result");

      const outcomes = (finalRows || [])
        .filter((r) => typeof r.question.id === "number" && r.question.id > 0)
        .map((r) => ({
          questionId: r.question.id as number,
          isCorrect: r.status === "correct",
        }));

      try {
        const res = await fetch("/api/games", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gameSlug: quizMeta.slug,
            topicSlug: quizMeta.topicSlug,
            score: finalScore,
            correctCount: finalCorrect,
            totalQuestions: totalQ,
            outcomes,
          }),
        });
        const data = await res.json();
        const xp = data.xpEarned || Math.max(15, finalCorrect * 14 + 10);
        setLastXpEarned(xp);
        if (data.updatedStats) {
          setUserProfile((prev) => ({
            ...prev,
            ...data.updatedStats,
          }));
        }
        setRecentScores((prev) => [
          {
            id: Date.now(),
            gameSlug: quizMeta.slug,
            score: finalScore,
            xpEarned: xp,
          },
          ...prev.slice(0, 8),
        ]);
        onRoundComplete?.(xp);
      } catch {
        setLastXpEarned(Math.max(15, finalCorrect * 14 + 10));
      } finally {
        setSubmittingRound(false);
      }
    },
    [muted, onRoundComplete]
  );

  function handleOptionSelect(optionIdx: number) {
    if (!activeQuiz || answerState !== "idle") return;
    if (eliminatedIndices.includes(optionIdx)) return;

    const currentQ = activeQuiz.questions[qIndex];
    const isCorrect = optionIdx === currentQ.correctIndex;
    setSelectedIdx(optionIdx);

    if (isCorrect) {
      const speedBonus = Math.min(10, Math.floor(timeLeft / 2));
      const nextCombo = combo + 1;
      const comboBonus = nextCombo >= 2 ? nextCombo * 2 : 0;
      const pts = 20 + speedBonus + comboBonus;

      setAnswerState("correct");
      setRoundScore((prev) => prev + pts);
      setCorrectCount((prev) => prev + 1);
      setCombo(nextCombo);
      setBestCombo((prev) => Math.max(prev, nextCombo));
      playFeedbackTone("correct", muted);

      setReviewRows((prev) => [
        ...prev,
        {
          question: currentQ,
          selectedIndex: optionIdx,
          status: "correct",
          pointsAwarded: pts,
        },
      ]);
    } else {
      setAnswerState("wrong");
      setCombo(0);
      playFeedbackTone("wrong", muted);

      setReviewRows((prev) => [
        ...prev,
        {
          question: currentQ,
          selectedIndex: optionIdx,
          status: "wrong",
          pointsAwarded: 0,
        },
      ]);
    }
  }

  function advanceQuestion(
    overrideScore = roundScore,
    overrideCorrect = correctCount,
    overrideRows: AnswerReviewRow[] = reviewRows
  ) {
    if (!activeQuiz) return;
    const nextIdx = qIndex + 1;
    if (nextIdx < activeQuiz.questions.length) {
      setQIndex(nextIdx);
      setSelectedIdx(null);
      setAnswerState("idle");
      setEliminatedIndices([]);
      setShowHint(false);
      setTimeLeft(QUESTION_TIME_SECONDS);
      setQuestionTimeCap(QUESTION_TIME_SECONDS);
      setBookmarkFeedback(null);
    } else {
      finishRound(
        overrideScore,
        overrideCorrect,
        activeQuiz.questions.length,
        activeQuiz,
        overrideRows
      );
    }
  }

  // Power-Up Lifelines
  function handleFiftyFifty() {
    if (!activeQuiz || answerState !== "idle" || usedFiftyFifty) return;
    const currentQ = activeQuiz.questions[qIndex];
    const wrongIndices = currentQ.options
      .map((_, i) => i)
      .filter((i) => i !== currentQ.correctIndex);

    if (wrongIndices.length <= 1) return;
    const shuffledWrong = [...wrongIndices].sort(() => Math.random() - 0.5);
    const toRemove = shuffledWrong.slice(0, Math.min(2, wrongIndices.length - 1));
    setEliminatedIndices(toRemove);
    setUsedFiftyFifty(true);
  }

  function handleRevealHint() {
    if (answerState !== "idle" || usedHint) return;
    setShowHint(true);
    setUsedHint(true);
  }

  function handleAddTime() {
    if (answerState !== "idle" || usedAddTime) return;
    setTimeLeft((prev) => prev + 10);
    setQuestionTimeCap((prev) => Math.max(prev, timeLeft + 10));
    setUsedAddTime(true);
  }

  function handleSkipQuestion() {
    if (!activeQuiz || answerState !== "idle" || usedSkip) return;
    const currentQ = activeQuiz.questions[qIndex];
    if (!currentQ) return;
    setUsedSkip(true);
    setCombo(0);
    const nextRows: AnswerReviewRow[] = [
      ...reviewRows,
      {
        question: currentQ,
        selectedIndex: null,
        status: "skipped",
        pointsAwarded: 0,
      },
    ];
    setReviewRows(nextRows);
    advanceQuestion(roundScore, correctCount, nextRows);
  }

  async function handleToggleBookmark(targetQuestionId?: number) {
    const q = targetQuestionId
      ? { id: targetQuestionId }
      : activeQuiz?.questions[qIndex];
    if (!q?.id) {
      setBookmarkFeedback("Practice prompt — DB questions support saving!");
      return;
    }
    try {
      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: q.id }),
      });
      const json = await res.json();
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        if (json.bookmarked) next.add(q.id!);
        else next.delete(q.id!);
        return next;
      });
      setBookmarkFeedback(json.bookmarked ? "Saved to Saved Tab ✓" : "Removed from Saved");
    } catch {
      setBookmarkFeedback("Could not update bookmark");
    }
  }

  const currentQuestion = activeQuiz?.questions[qIndex] || null;
  const totalQuestionsInRound = activeQuiz?.questions.length || MAX_QUIZ_QUESTIONS;

  const visibleSubjects = useMemo(() => {
    return showAllSubjects ? subjects : subjects.slice(0, 6);
  }, [subjects, showAllSubjects]);

  const progressRatio = useMemo(() => {
    return Math.min(
      100,
      Math.round((userProfile.dailyQuestionsDone / userProfile.dailyTarget) * 100)
    );
  }, [userProfile.dailyQuestionsDone, userProfile.dailyTarget]);

  const timerPct = Math.max(
    0,
    Math.min(100, Math.round((timeLeft / Math.max(1, questionTimeCap)) * 100))
  );

  const accuracyPct =
    totalQuestionsInRound > 0
      ? Math.round((correctCount / totalQuestionsInRound) * 100)
      : 0;

  return (
    <div className="w-full max-w-[440px] mx-auto select-none">
      {/* ============================================================
          SCREEN 1: QUIZ GAMES LOBBY / HUB
      ============================================================ */}
      {screen === "hub" && (
        <div className="rounded-[28px] sm:rounded-[34px] bg-gradient-to-b from-[#7E6CF6] via-[#B4A7FA] to-[#F3F0FF] p-3 sm:p-4 shadow-xl text-slate-900 space-y-4 sm:space-y-5 border border-white/40">
          {/* Top Header Bar: Avatar + Name + Rank on Left | Orange XP Pill on Right */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-11 w-11 rounded-full bg-white p-0.5 shadow-md shrink-0">
                <div className="h-full w-full rounded-full bg-gradient-to-br from-[#FCD34D] to-[#F97316] flex items-center justify-center text-white font-black text-sm">
                  {formatAvatarInitials(userProfile.name)}
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-white truncate">
                  {userProfile.name}
                </p>
                <span className="inline-flex items-center rounded-full bg-white/25 backdrop-blur-sm px-2 py-0.5 text-[10px] font-bold text-white">
                  Rank #{userProfile.rank} • {trackFilter.toUpperCase()}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
                onClick={() => setMuted((m) => !m)}
                className="h-11 w-11 rounded-full bg-white/20 text-white inline-flex items-center justify-center hover:bg-white/30"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <div className="min-h-[44px] rounded-full bg-white px-3 shadow-md inline-flex items-center gap-1.5">
                <span className="h-6 w-6 rounded-full bg-[#FF6B2C] text-white inline-flex items-center justify-center">
                  <Zap className="h-3.5 w-3.5 fill-white" />
                </span>
                <span className="text-xs font-black text-slate-900 tabular-nums">
                  {userProfile.xpTotal}
                </span>
              </div>
            </div>
          </div>

          {/* Daily Task Card (5 Questions Goal) */}
          <div className="rounded-[24px] bg-white/28 backdrop-blur-md border border-white/45 p-4 flex items-center gap-3.5 shadow-sm">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-white/75 to-violet-100/80 flex items-center justify-center shadow-inner shrink-0">
              <Trophy className="h-8 w-8 text-[#5D4CE0]" />
            </div>
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-black text-slate-900">Daily Task</h2>
                  <p className="text-[11px] font-semibold text-slate-700/85">
                    Max 5 Questions / Quiz
                  </p>
                </div>
                <span className="h-7 w-7 rounded-full bg-white text-[#5D4CE0] inline-flex items-center justify-center shadow-xs shrink-0">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-white/60 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FF9F43] to-[#FF6B2C] transition-all duration-500"
                  style={{ width: `${Math.max(8, progressRatio)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-bold text-slate-700/90">
                <span>Progress</span>
                <span className="tabular-nums">
                  {userProfile.dailyQuestionsDone}/{userProfile.dailyTarget}
                </span>
              </div>
            </div>
          </div>

          {/* Track Picker Strip & No-Repeat Pool Counter */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-white/85 px-3 py-2 text-xs">
              <span className="font-extrabold text-[#5D4CE0]">
                {gameProgress.newCount} new / {gameProgress.revisionCount} revision
              </span>
              <button
                type="button"
                onClick={() => setConfirmResetGame(true)}
                className="min-h-[44px] px-3 rounded-full bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
              >
                Reset progress
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white/25 p-1 backdrop-blur-sm">
            {(
              [
                { id: "bcom", label: "B.Com" },
                { id: "bsc", label: "B.Sc." },
                { id: "cma", label: "CMA" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTrackFilter(t.id);
                  setShowAllSubjects(false);
                  loadHub(t.id);
                }}
                className={`min-h-[44px] rounded-xl text-xs font-extrabold transition ${
                  trackFilter === t.id
                    ? "bg-white text-[#5D4CE0] shadow-xs"
                    : "text-white/95 hover:bg-white/15"
                }`}
              >
                {t.label}
              </button>
            ))}
            </div>
          </div>

          {/* Quiz Subjects Quick Row ("Quiz" + "View all") */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-sm font-black text-white drop-shadow-xs">
                Quiz by Subject
              </h2>
              <button
                type="button"
                onClick={() => setShowAllSubjects((s) => !s)}
                className="text-xs font-bold text-white/90 hover:text-white underline-offset-2 hover:underline"
              >
                {showAllSubjects ? "Show less" : `View all (${subjects.length})`}
              </button>
            </div>

            {loading ? (
              <div className="grid grid-cols-5 gap-2 animate-pulse">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div key={n} className="h-20 rounded-2xl bg-white/35" />
                ))}
              </div>
            ) : (
              <div
                className={
                  showAllSubjects
                    ? "grid grid-cols-3 gap-2.5"
                    : "flex gap-2.5 overflow-x-auto no-scrollbar pb-1"
                }
              >
                {visibleSubjects.map((subj) => {
                  const Icon = pickSubjectIcon(subj.name);
                  return (
                    <button
                      key={subj.id}
                      type="button"
                      onClick={() =>
                        startQuiz({
                          slug: subj.slug,
                          title: subj.name,
                          questions: subj.questions,
                        })
                      }
                      className={`${
                        showAllSubjects ? "w-full" : "w-[74px] shrink-0"
                      } flex flex-col items-center gap-1.5 group`}
                    >
                      <span className="h-14 w-14 rounded-2xl bg-white/85 group-hover:bg-white group-active:scale-95 transition flex items-center justify-center shadow-sm border border-white">
                        <Icon className="h-6 w-6 text-[#5D4CE0]" />
                      </span>
                      <span className="text-[11px] font-bold text-slate-800 line-clamp-1 text-center w-full">
                        {subj.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* More Games (2-Column Illustrated Cards matching Screenshot 1) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-sm font-black text-slate-900">More Games</h2>
              <Link
                href="/leaderboard"
                className="text-xs font-bold text-[#5D4CE0] hover:underline"
              >
                Leaderboard →
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 gap-3 animate-pulse">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-48 rounded-[24px] bg-white/60" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {decks.map((deck) => (
                  <div
                    key={deck.slug}
                    className="rounded-[22px] sm:rounded-[24px] bg-white p-2.5 sm:p-3.5 shadow-md flex flex-col justify-between gap-2.5 sm:gap-3 border border-white/80 min-w-0"
                  >
                    <div className="h-20 sm:h-24 rounded-2xl bg-[#F4F2FF] flex items-center justify-center relative overflow-hidden">
                      <span className="absolute top-2 right-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#5D4CE0] shadow-2xs">
                        {deck.questionCount ?? deck.questions.length} Q
                      </span>
                      {renderDeckEmblem(deck.iconKey)}
                    </div>

                    <div className="space-y-0.5">
                      <h3 className="text-sm font-black text-slate-900 leading-tight line-clamp-1">
                        {deck.title}
                      </h3>
                      <p className="text-[11px] font-semibold text-slate-500 line-clamp-1">
                        {deck.summaryLabel ?? `${deck.questions.length} Questions`}
                      </p>
                      {deck.shortfallReason && (
                        <p className="text-[10px] font-semibold text-amber-700 line-clamp-2">
                          {deck.shortfallReason}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-0.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
                        <Crown className="h-3.5 w-3.5 text-amber-500 fill-amber-400" />
                        {(deck.playersCount / 1000).toFixed(1)}k
                      </span>
                      <button
                        type="button"
                        aria-label={`Play ${deck.title}`}
                        onClick={() =>
                          startQuiz({
                            slug: deck.slug,
                            title: deck.title,
                            topicSlug: deck.topicSlug,
                            questions: deck.questions,
                          })
                        }
                        className="h-11 w-11 rounded-full bg-[#FF6B2C] hover:bg-[#ea581c] active:scale-95 transition text-white inline-flex items-center justify-center shadow-md shadow-orange-500/30 shrink-0"
                      >
                        <Play className="h-4 w-4 fill-white ml-0.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Compact Recent Rounds Footer + Quick Dock */}
          {recentScores.length > 0 && (
            <div className="rounded-2xl bg-white/80 backdrop-blur-sm p-3 space-y-1.5 border border-white">
              <p className="text-[11px] font-extrabold text-slate-600">Recent Blitz Rounds</p>
              {recentScores.slice(0, 3).map((r) => (
                <div key={r.id} className="flex justify-between text-xs font-semibold text-slate-700">
                  <span className="capitalize truncate pr-2">
                    {r.gameSlug.replace(/-/g, " ")}
                  </span>
                  <span className="font-extrabold text-[#5D4CE0] shrink-0">
                    {r.score} pts (+{r.xpEarned} XP)
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Clean Mobile Dock Shortcuts matching Screenshot 1 */}
          <div className="rounded-2xl bg-white p-2 shadow-sm grid grid-cols-4 text-center text-[10px] font-bold text-slate-500">
            <span className="flex flex-col items-center gap-0.5 text-[#FF6B2C]">
              <span className="h-7 w-7 rounded-full bg-[#FF6B2C] text-white inline-flex items-center justify-center">
                <Zap className="h-3.5 w-3.5 fill-white" />
              </span>
              Explore
            </span>
            <Link href="/leaderboard" className="flex flex-col items-center gap-0.5 hover:text-slate-900">
              <span className="h-7 w-7 inline-flex items-center justify-center">
                <Trophy className="h-4 w-4" />
              </span>
              Leaderboard
            </Link>
            <Link href="/bookmarks" className="flex flex-col items-center gap-0.5 hover:text-slate-900">
              <span className="h-7 w-7 inline-flex items-center justify-center">
                <Bookmark className="h-4 w-4" />
              </span>
              Bookmarks
            </Link>
            <Link href="/courses" className="flex flex-col items-center gap-0.5 hover:text-slate-900">
              <span className="h-7 w-7 inline-flex items-center justify-center">
                <BookOpen className="h-4 w-4" />
              </span>
              Subjects
            </Link>
          </div>
        </div>
      )}

      {/* ============================================================
          SCREEN 2: ACTIVE QUIZ GAMEPLAY (MAX 5 QUESTIONS)
      ============================================================ */}
      {screen === "play" && activeQuiz && currentQuestion && (
        <div className="rounded-[34px] bg-gradient-to-b from-[#7E6CF6] via-[#B4A7FA] to-[#F3F0FF] p-4 shadow-xl text-slate-900 space-y-4 border border-white/40">
          {/* Top Bar: Back | Question X/5 | Bookmark */}
          <div className="flex items-center justify-between pt-1">
            {isEmbedded ? (
              <button
                type="button"
                aria-label="Restart 5-question quiz"
                onClick={() => startQuiz(activeQuiz)}
                className="h-11 w-11 rounded-full bg-white text-slate-800 inline-flex items-center justify-center shadow-md active:scale-95"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                aria-label="Back to quiz hub"
                onClick={() => setScreen("hub")}
                className="h-11 w-11 rounded-full bg-white text-slate-800 inline-flex items-center justify-center shadow-md active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}

            <div className="text-center min-w-0">
              <p className="text-sm font-extrabold text-white">
                Question {qIndex + 1}/{totalQuestionsInRound}
              </p>
              <p className="text-[10px] font-bold text-white/85 truncate max-w-[180px]">
                {activeQuiz.title} • Score {roundScore}
              </p>
            </div>

            <button
              type="button"
              aria-label="Bookmark question"
              onClick={() => handleToggleBookmark()}
              className={`h-11 w-11 rounded-full inline-flex items-center justify-center shadow-md active:scale-95 ${
                currentQuestion.id && bookmarkedIds.has(currentQuestion.id)
                  ? "bg-[#FF6B2C] text-white"
                  : "bg-white text-slate-800"
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${
                  currentQuestion.id && bookmarkedIds.has(currentQuestion.id)
                    ? "fill-white"
                    : ""
                }`}
              />
            </button>
          </div>

          {bookmarkFeedback && (
            <p className="text-center text-[11px] font-bold text-white bg-black/20 rounded-full py-1 px-3 mx-auto w-fit">
              {bookmarkFeedback}
            </p>
          )}

          {/* White Arena Sheet */}
          <div className="rounded-[28px] bg-white p-4 shadow-xl space-y-4">
            {/* Lavender Gradient Question Prompt Card */}
            <div className="rounded-[22px] bg-gradient-to-br from-[#A695FB] via-[#C3B8FD] to-[#E6E0FF] p-5 min-h-[132px] flex flex-col items-center justify-center text-center gap-2 relative">
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[10px] font-extrabold text-[#5D4CE0]">
                  {currentQuestion.topicName || currentQuestion.subjectName}
                </span>
                {combo >= 2 && (
                  <span className="rounded-full bg-[#FF6B2C] text-white px-2.5 py-0.5 text-[10px] font-black">
                    🔥 {combo}x Combo
                  </span>
                )}
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                {currentQuestion.prompt}
              </h2>
            </div>

            {/* Countdown Timer Row */}
            <div className="flex items-center gap-2.5 px-1">
              <span className="text-xs font-bold text-slate-500 shrink-0">Time</span>
              <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden p-0.5">
                <div
                  className={`h-full rounded-full transition-all duration-1000 ${
                    timeLeft <= 5
                      ? "bg-rose-500"
                      : "bg-gradient-to-r from-[#FFB347] to-[#FF6B2C]"
                  }`}
                  style={{ width: `${timerPct}%` }}
                />
              </div>
              <span
                className={`text-xs font-extrabold tabular-nums shrink-0 ${
                  timeLeft <= 5 ? "text-rose-600" : "text-[#D97706]"
                }`}
              >
                00:{String(timeLeft).padStart(2, "0")}
              </span>
            </div>

            {/* A / B / C / D Option Pills */}
            <div className="space-y-2.5">
              {currentQuestion.options.map((opt, idx) => {
                const letter = String.fromCharCode(65 + idx);
                const isEliminated = eliminatedIndices.includes(idx);
                const isRevealed = answerState !== "idle";
                const isCorrectOpt = idx === currentQuestion.correctIndex;
                const isChosen = idx === selectedIdx;

                let cardStyle =
                  "bg-white border-slate-200 hover:border-[#8D7DF8] text-slate-800";
                let badgeStyle = "text-slate-600 bg-slate-100";
                let rightIcon: React.ReactNode = (
                  <span className="h-5 w-5 rounded-full border border-slate-300 shrink-0" />
                );

                if (isEliminated) {
                  cardStyle =
                    "bg-slate-50 border-slate-100 text-slate-400 opacity-35 line-through cursor-not-allowed";
                } else if (isRevealed && isCorrectOpt) {
                  cardStyle =
                    "bg-[#B4F0D3] border-[#22C55E] text-emerald-950 shadow-xs";
                  badgeStyle = "bg-emerald-600 text-white";
                  rightIcon = (
                    <span className="h-6 w-6 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center shrink-0">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  );
                } else if (isRevealed && isChosen && !isCorrectOpt) {
                  cardStyle = "bg-[#FFE4E6] border-[#F43F5E] text-rose-950";
                  badgeStyle = "bg-rose-600 text-white";
                  rightIcon = (
                    <span className="h-6 w-6 rounded-full bg-rose-600 text-white inline-flex items-center justify-center shrink-0">
                      <X className="h-3.5 w-3.5" />
                    </span>
                  );
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isEliminated || isRevealed}
                    onClick={() => handleOptionSelect(idx)}
                    className={`w-full min-h-[50px] px-3.5 py-2.5 rounded-2xl border-2 flex items-center justify-between gap-2.5 text-left transition active:scale-[0.99] ${cardStyle}`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span
                        className={`h-7 w-7 rounded-xl text-xs font-black inline-flex items-center justify-center shrink-0 ${badgeStyle}`}
                      >
                        {letter}
                      </span>
                      <span className="text-xs sm:text-sm font-bold leading-snug">
                        {opt}
                      </span>
                    </span>
                    {rightIcon}
                  </button>
                );
              })}
            </div>

            {/* Optional Hint Callout */}
            {showHint && answerState === "idle" && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
                <Lightbulb className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                <p>
                  <span className="font-extrabold">Topper Clue: </span>
                  {currentQuestion.hint}
                </p>
              </div>
            )}

            {/* Answer Explanation + Crisp Continue CTA */}
            {answerState !== "idle" && (
              <div className="rounded-2xl bg-[#F4F2FF] border border-[#DDD7FE] p-3.5 space-y-2.5">
                <p className="text-xs font-extrabold text-[#4E3ED4]">
                  {answerState === "correct"
                    ? "Spot on! Keep your streak alive."
                    : answerState === "timeout"
                      ? "Time ran out — here is the verified concept:"
                      : "Not quite — review why the green answer is right:"}
                </p>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {currentQuestion.explanation}
                </p>
                <button
                  type="button"
                  onClick={() => advanceQuestion()}
                  className="w-full h-11 rounded-2xl bg-[#FF6B2C] hover:bg-[#ea581c] text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shadow-md shadow-orange-500/25"
                >
                  {qIndex + 1 >= totalQuestionsInRound
                    ? "See Final Rank & Results"
                    : "Next Question"}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* 4 Orange Power-Up Lifelines Bar matching Screenshot Screen 2 */}
            <div className="grid grid-cols-4 gap-2 pt-1">
              <button
                type="button"
                disabled={usedFiftyFifty || answerState !== "idle"}
                onClick={handleFiftyFifty}
                className={`rounded-2xl py-2.5 px-1 flex flex-col items-center justify-center gap-0.5 text-white transition ${
                  usedFiftyFifty || answerState !== "idle"
                    ? "bg-orange-200 text-orange-700 cursor-not-allowed"
                    : "bg-[#FF6B2C] hover:bg-[#ea581c] shadow-sm shadow-orange-500/25 active:scale-95"
                }`}
              >
                <span className="text-xs font-black tracking-tight">50/50</span>
                <span className="text-[10px] font-bold opacity-95">
                  {usedFiftyFifty ? "Used" : "Answer"}
                </span>
              </button>

              <button
                type="button"
                disabled={usedHint || answerState !== "idle"}
                onClick={handleRevealHint}
                className={`rounded-2xl py-2.5 px-1 flex flex-col items-center justify-center gap-0.5 text-white transition ${
                  usedHint || answerState !== "idle"
                    ? "bg-orange-200 text-orange-700 cursor-not-allowed"
                    : "bg-[#FF6B2C] hover:bg-[#ea581c] shadow-sm shadow-orange-500/25 active:scale-95"
                }`}
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span className="text-[10px] font-bold opacity-95">
                  {usedHint ? "Used" : "Clue"}
                </span>
              </button>

              <button
                type="button"
                disabled={usedAddTime || answerState !== "idle"}
                onClick={handleAddTime}
                className={`rounded-2xl py-2.5 px-1 flex flex-col items-center justify-center gap-0.5 text-white transition ${
                  usedAddTime || answerState !== "idle"
                    ? "bg-orange-200 text-orange-700 cursor-not-allowed"
                    : "bg-[#FF6B2C] hover:bg-[#ea581c] shadow-sm shadow-orange-500/25 active:scale-95"
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span className="text-[10px] font-bold opacity-95">
                  {usedAddTime ? "Used" : "Add Time"}
                </span>
              </button>

              <button
                type="button"
                disabled={usedSkip || answerState !== "idle"}
                onClick={handleSkipQuestion}
                className={`rounded-2xl py-2.5 px-1 flex flex-col items-center justify-center gap-0.5 text-white transition ${
                  usedSkip || answerState !== "idle"
                    ? "bg-orange-200 text-orange-700 cursor-not-allowed"
                    : "bg-[#FF6B2C] hover:bg-[#ea581c] shadow-sm shadow-orange-500/25 active:scale-95"
                }`}
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span className="text-[10px] font-bold opacity-95">
                  {usedSkip ? "Used" : "Skip"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          SCREEN 3: QUIZ COMPLETION & RANK CELEBRATION
      ============================================================ */}
      {screen === "result" && activeQuiz && (
        <div className="rounded-[34px] bg-gradient-to-b from-[#7E6CF6] via-[#B4A7FA] to-[#F3F0FF] p-4 shadow-xl text-slate-900 space-y-4 border border-white/40">
          {/* Top Summary Pill Strip */}
          <div className="rounded-t-[24px] rounded-b-xl bg-white/25 backdrop-blur-md border border-white/40 px-4 py-3 flex items-center justify-between text-white">
            <span className="text-xs font-extrabold">
              Correct Answer {correctCount}/{totalQuestionsInRound}
            </span>
            <span className="rounded-full bg-[#FF6B2C] px-2.5 py-0.5 text-[11px] font-black">
              {submittingRound ? "Saving XP..." : `+${lastXpEarned} XP`}
            </span>
          </div>

          {/* White Celebration Card with Purple Rank Ribbon Crest */}
          <div className="rounded-[28px] bg-white p-6 shadow-xl flex flex-col items-center text-center space-y-5">
            {/* Ribbon Banner Crest matching Screenshot Screen 3 */}
            <div className="relative pt-7 pb-6 px-6 sm:px-8 rounded-2xl rounded-b-[46px] bg-gradient-to-b from-[#8F7CF9] via-[#B6AAFC] to-[#DED8FF] text-white shadow-lg w-full max-w-[205px]">
              {/* Top Horizontal Ribbon Bar */}
              <div className="absolute -top-2 inset-x-3 h-3 rounded-full bg-[#6955E8] shadow-xs" />

              {/* Avatar Perched Inside Frame */}
              <div className="mx-auto -mt-12 mb-3 h-16 w-16 rounded-2xl bg-white p-1 shadow-md border-2 border-[#7C6CF6]">
                <div className="h-full w-full rounded-xl bg-gradient-to-br from-[#FCD34D] to-[#F97316] flex items-center justify-center text-white font-black text-lg">
                  {formatAvatarInitials(userProfile.name)}
                </div>
              </div>

              <p className="text-sm font-extrabold truncate">{userProfile.name}</p>
              <p className="text-[11px] font-semibold text-white/90 mt-1">Rank</p>
              <p className="text-4xl font-black tracking-tight tabular-nums leading-none mt-0.5">
                {userProfile.rank}
              </p>
            </div>

            {/* KPI Chips */}
            <div className="grid grid-cols-3 gap-2 w-full">
              <div className="rounded-2xl bg-[#F4F2FF] p-2.5">
                <p className="text-[10px] font-bold text-slate-500">Score</p>
                <p className="text-sm font-black text-[#5D4CE0] tabular-nums">{roundScore}</p>
              </div>
              <div className="rounded-2xl bg-[#E5F4EC] p-2.5">
                <p className="text-[10px] font-bold text-emerald-700">Accuracy</p>
                <p className="text-sm font-black text-emerald-900 tabular-nums">{accuracyPct}%</p>
              </div>
              <div className="rounded-2xl bg-amber-50 p-2.5">
                <p className="text-[10px] font-bold text-amber-700">Best Streak</p>
                <p className="text-sm font-black text-amber-900 tabular-nums">{bestCombo}x</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-lg font-black text-slate-900 leading-snug">
                {correctCount >= 3
                  ? "Congratulations, you've completed this quiz!"
                  : "Good effort! You completed this quiz!"}
              </h2>
              <p className="text-xs text-slate-500 max-w-[260px] mx-auto">
                Let&apos;s keep testing your knowledge by playing more 5-question quizzes!
              </p>
            </div>

            {/* Review Answers Expandable Toggle */}
            <button
              type="button"
              onClick={() => setShowReviewList((r) => !r)}
              className="text-xs font-extrabold text-[#5D4CE0] inline-flex items-center gap-1 hover:underline"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {showReviewList
                ? "Hide Answer Breakdown"
                : `Review All ${reviewRows.length} Questions`}
            </button>

            {showReviewList && (
              <div className="w-full space-y-2 text-left">
                {reviewRows.map((row, idx) => (
                  <div
                    key={idx}
                    className={`rounded-2xl p-3 text-xs border ${
                      row.status === "correct"
                        ? "bg-emerald-50/70 border-emerald-200"
                        : "bg-rose-50/70 border-rose-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-extrabold text-slate-900">
                        Q{idx + 1}. {row.question.prompt}
                      </p>
                      {row.question.id && (
                        <button
                          type="button"
                          onClick={() => handleToggleBookmark(row.question.id)}
                          className={`h-7 px-2 rounded-full text-[10px] font-bold inline-flex items-center gap-1 shrink-0 border ${
                            bookmarkedIds.has(row.question.id)
                              ? "bg-amber-100 border-amber-300 text-amber-900"
                              : "bg-white border-slate-200 text-slate-600"
                          }`}
                        >
                          <Bookmark
                            className={`h-3 w-3 ${
                              bookmarkedIds.has(row.question.id) ? "fill-amber-500 text-amber-500" : ""
                            }`}
                          />
                          {bookmarkedIds.has(row.question.id) ? "Saved" : "Save"}
                        </button>
                      )}
                    </div>
                    <p className="mt-1 font-bold text-emerald-800">
                      Correct: {row.question.options[row.question.correctIndex]}
                    </p>
                    <p className="mt-0.5 text-slate-600">{row.question.explanation}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Orange CTA Buttons matching Screenshot Screen 3 */}
            <div className="w-full space-y-2.5 pt-1">
              {!isEmbedded ? (
                <button
                  type="button"
                  onClick={() => {
                    setScreen("hub");
                    loadHub(trackFilter, String(Date.now()));
                  }}
                  className="w-full h-12 rounded-2xl bg-[#FF6B2C] hover:bg-[#ea581c] active:scale-[0.99] transition text-white text-sm font-extrabold shadow-lg shadow-orange-500/30"
                >
                  Explore More (Deal Fresh Set)
                </button>
              ) : (
                <Link
                  href="/games"
                  className="w-full h-12 rounded-2xl bg-[#FF6B2C] hover:bg-[#ea581c] text-white text-sm font-extrabold shadow-lg shadow-orange-500/30 inline-flex items-center justify-center"
                >
                  Explore All Games
                </Link>
              )}
              <button
                type="button"
                onClick={() => startQuiz(activeQuiz)}
                className="w-full min-h-[44px] rounded-2xl bg-[#F4F2FF] hover:bg-[#EAE6FE] text-[#5D4CE0] text-xs font-extrabold"
              >
                Play Again ({totalQuestionsInRound} Questions)
              </button>
            </div>
          </div>
        </div>
      )}
      {confirmResetGame && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
          <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto scroll-touch rounded-[26px] bg-white p-5 space-y-4 shadow-2xl text-slate-900">
            <h2 className="text-base font-extrabold">Reset Game Quiz Progress?</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              This clears your seen and mistake tracking in Game mode so all questions are dealt fresh.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetGame(false)}
                className="flex-1 min-h-[44px] rounded-full border border-slate-200 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={resetGameProgress}
                className="flex-1 min-h-[44px] rounded-full bg-rose-600 text-white text-xs font-extrabold"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
