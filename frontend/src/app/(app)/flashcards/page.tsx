"use client";

import React, { useEffect, useState } from "react";
import { Layers, Plus, RotateCw, CheckCircle2, Sparkles, WifiOff } from "lucide-react";
import { useCourse } from "@/components/providers/CourseProvider";

interface FlashcardRow {
  id: number;
  front: string;
  back: string;
  hint: string | null;
  sourceUrl: string | null;
  sourceKind: string;
  intervalDays: number;
  repetitions: number;
  easeFactor: number;
  nextReviewAt: string;
  subjectName: string | null;
  topicName: string | null;
}

export default function FlashcardsPage() {
  const { trackSlug } = useCourse();
  const [loading, setLoading] = useState(true);
  const [dueCards, setDueCards] = useState<FlashcardRow[]>([]);
  const [allCards, setAllCards] = useState<FlashcardRow[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [showAllMode, setShowAllMode] = useState(false);
  const [deckFilter, setDeckFilter] = useState<"all" | "tricks" | "laws" | "mistakes">("all");
  const [offlineUsed, setOfflineUsed] = useState(false);

  const [newFront, setNewFront] = useState("");
  const [newBack, setNewBack] = useState("");
  const [newHint, setNewHint] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  async function loadCards() {
    setLoading(true);
    const cacheKey = `sp_flashcards_${trackSlug}`;
    try {
      const res = await fetch("/api/flashcards");
      if (!res.ok) throw new Error("offline");
      const data = await res.json();
      setDueCards(data.dueCards || []);
      setAllCards(data.allCards || []);
      setOfflineUsed(false);
      localStorage.setItem(cacheKey, JSON.stringify(data));
    } catch {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        setDueCards(parsed.dueCards || []);
        setAllCards(parsed.allCards || []);
        setOfflineUsed(true);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackSlug]);

  const baseList = showAllMode ? allCards : dueCards;
  const activeList = baseList.filter((c) => {
    if (deckFilter === "all") return true;
    if (deckFilter === "tricks") {
      return c.sourceKind === "starter_trick" || c.sourceKind === "starter_formula" || c.sourceKind === "starter_concept";
    }
    if (deckFilter === "laws") return c.sourceKind === "starter_law";
    return c.sourceKind === "wrong_answer" || c.sourceKind === "bookmark" || c.sourceKind === "ai_doubt";
  });
  const currentCard = activeList[0] || null;

  async function gradeCard(quality: 0 | 2 | 4 | 5) {
    if (!currentCard) return;
    setFlipped(false);
    const res = await fetch("/api/flashcards", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: currentCard.id, quality }),
    });
    const d = await res.json();
    if (res.ok) {
      setToast(
        `Scheduled next review in ${d.card?.intervalDays ?? 1} day(s) (+${d.xpEarned || 5} XP)`
      );
      setTimeout(() => setToast(null), 2500);
      await loadCards();
    }
  }

  async function createCard(e: React.FormEvent) {
    e.preventDefault();
    if (!newFront.trim() || !newBack.trim()) return;
    const res = await fetch("/api/flashcards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        front: newFront.trim(),
        back: newBack.trim(),
        hint: newHint.trim() || undefined,
      }),
    });
    if (res.ok) {
      setNewFront("");
      setNewBack("");
      setNewHint("");
      setShowCreate(false);
      setToast("Flashcard added cleanly to SM-2 deck!");
      await loadCards();
    }
  }

  return (
    <div className="max-w-md md:max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Layers className="h-6 w-6 text-[#7C6CF6]" />
            {trackSlug.toUpperCase()} SM-2 Flashcards
          </h1>
          <p className="text-xs text-slate-500">
            Auto-created from your wrong answers, game mistakes, bookmarks & AI doubts. Works offline.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((s) => !s)}
          className="h-10 px-4 rounded-full bg-[#7C6CF6] text-white text-xs font-extrabold inline-flex items-center gap-1"
        >
          <Plus className="h-4 w-4" /> New Card
        </button>
      </div>

      {offlineUsed && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs font-bold text-amber-900 flex items-center gap-2">
          <WifiOff className="h-4 w-4" /> Offline mode active — showing cached {trackSlug.toUpperCase()} flashcards.
        </div>
      )}

      {toast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <Sparkles className="h-4 w-4" /> {toast}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={createCard}
          className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
        >
          <input
            type="text"
            required
            placeholder="Front (Question / Formula prompt)"
            value={newFront}
            onChange={(e) => setNewFront(e.target.value)}
            className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm font-semibold"
          />
          <textarea
            required
            rows={3}
            placeholder="Back (Answer & Worked Step)"
            value={newBack}
            onChange={(e) => setNewBack(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-xs"
          />
          <input
            type="text"
            placeholder="Optional Hint"
            value={newHint}
            onChange={(e) => setNewHint(e.target.value)}
            className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-xs"
          />
          <button
            type="submit"
            className="h-10 px-5 rounded-xl bg-[#1C1C22] text-white text-xs font-extrabold"
          >
            Save Flashcard
          </button>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span>
          Due Now: <strong>{dueCards.length}</strong> • Total in {trackSlug.toUpperCase()}:{" "}
          <strong>{allCards.length}</strong>
        </span>
        <button
          type="button"
          onClick={() => {
            setShowAllMode((s) => !s);
            setFlipped(false);
          }}
          className="text-[#7C6CF6] hover:underline"
        >
          {showAllMode ? "Switch to Due Queue" : "Practice All Cards"}
        </button>
      </div>

      {/* Category Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: "all", label: `All (${baseList.length})` },
          { id: "tricks", label: "⚡ Tricks & Formulas" },
          { id: "laws", label: "⚖️ Laws & Sections" },
          { id: "mistakes", label: "🔁 Mistakes & Saved" },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setDeckFilter(f.id as typeof deckFilter);
              setFlipped(false);
            }}
            className={`h-8 px-3 rounded-full text-xs font-bold shrink-0 ${
              deckFilter === f.id
                ? "bg-[#7C6CF6] text-white"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-64 rounded-3xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      ) : !currentCard ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
          <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
          <p className="font-extrabold text-base">All caught up for today!</p>
          <p className="text-xs text-slate-500">
            Wrong answers from mock tests, game levels, or AI doubts appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            onClick={() => setFlipped((f) => !f)}
            className="cursor-pointer rounded-[28px] bg-white dark:bg-slate-900 border-2 border-[#7C6CF6]/30 p-6 min-h-[250px] flex flex-col justify-between shadow-lg transition hover:border-[#7C6CF6]"
          >
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-2.5 py-0.5 capitalize">
                {currentCard.subjectName || currentCard.sourceKind.replace(/_/g, " ")}
              </span>
              <span className="text-slate-400 inline-flex items-center gap-1">
                <RotateCw className="h-3.5 w-3.5" /> Tap card to flip
              </span>
            </div>

            <div className="py-5 text-center space-y-3">
              {!flipped ? (
                <>
                  <p className="text-base sm:text-lg font-extrabold leading-snug">
                    {currentCard.front}
                  </p>
                  {currentCard.hint && (
                    <p className="text-xs text-slate-500 italic">Hint: {currentCard.hint}</p>
                  )}
                </>
              ) : (
                <div className="space-y-2 text-left rounded-2xl bg-[#E4F3EC] dark:bg-emerald-950/30 p-4">
                  <p className="text-xs font-extrabold uppercase text-emerald-700">Answer</p>
                  <p className="text-sm font-semibold whitespace-pre-line">{currentCard.back}</p>
                </div>
              )}
            </div>

            <div className="flex justify-between text-[11px] text-slate-400 font-semibold">
              <span>Reps: {currentCard.repetitions}</span>
              <span>Interval: {currentCard.intervalDays}d</span>
            </div>
          </div>

          {flipped && (
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => gradeCard(0)}
                className="h-12 rounded-2xl bg-rose-100 text-rose-900 text-xs font-extrabold"
              >
                Again
                <span className="block text-[10px] font-semibold">1 day</span>
              </button>
              <button
                type="button"
                onClick={() => gradeCard(2)}
                className="h-12 rounded-2xl bg-amber-100 text-amber-900 text-xs font-extrabold"
              >
                Hard
                <span className="block text-[10px] font-semibold">Soon</span>
              </button>
              <button
                type="button"
                onClick={() => gradeCard(4)}
                className="h-12 rounded-2xl bg-blue-100 text-blue-900 text-xs font-extrabold"
              >
                Good
                <span className="block text-[10px] font-semibold">SM-2</span>
              </button>
              <button
                type="button"
                onClick={() => gradeCard(5)}
                className="h-12 rounded-2xl bg-emerald-500 text-white text-xs font-extrabold"
              >
                Easy
                <span className="block text-[10px] font-semibold">+XP Boost</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
