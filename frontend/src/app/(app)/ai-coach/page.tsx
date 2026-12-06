"use client";

import React, { useEffect, useState } from "react";
import {
  Sparkles,
  Send,
  Upload,
  BarChart3,
  AlertCircle,
  ImagePlus,
  BookmarkPlus,
  Layers,
  RotateCcw,
  KeyRound,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useCourse } from "@/components/providers/CourseProvider";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface WorkSub {
  id: number;
  title: string;
  aiFeedbackJson: {
    strengths?: string[];
    mistakes?: string[];
    improvements?: string[];
    overallNote?: string;
  };
  createdAt: string;
}

interface AnalyticsData {
  scoreTrend: Array<{ id: number; label: string; title: string; accuracy: number }>;
  topicMastery: Array<{ topicName: string; accuracy: number; avgTimeSec: number; attempts: number }>;
  timeManagement: { avgTimePerQuestionSec: number; totalQuestionsAnswered: number; testsCompleted: number };
}

interface FreeApiItem {
  envVar: string;
  name: string;
  freeTier: string;
  url: string;
  supportsImages: boolean;
  configured: boolean;
}

const DISCLAIMER = "AI can make mistakes. Check important answers with your textbook or teacher.";

const SAMPLE_PROMPTS: Record<"bcom" | "bsc" | "cma", string[]> = {
  bcom: [
    "How is IGST adjusted against CGST & SGST?",
    "Golden Rules of Accounting with examples",
    "SLM vs WDV depreciation formula",
  ],
  bsc: [
    "Explain Newton's 2nd law & units check",
    "Le Chatelier's principle in equilibrium",
    "What is standard deviation vs variance?",
  ],
  cma: [
    "Explain Marginal Costing & P/V Ratio",
    "CRA-1 to CRA-4 Cost Audit forms ladder",
    "How to compute Material Price Variance?",
  ],
};

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result || ""));
      img.onload = () => {
        const maxDim = 1100;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

export default function AiCoachPage() {
  const { trackSlug } = useCourse();
  const [tab, setTab] = useState<"doubt" | "work" | "analytics">("doubt");

  const [conversationId, setConversationId] = useState<number | undefined>(undefined);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [lastQuestion, setLastQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [activeProvider, setActiveProvider] = useState<string>("fallback");
  const [freeApiGuide, setFreeApiGuide] = useState<FreeApiItem[]>([]);
  const [showApiGuide, setShowApiGuide] = useState(false);

  const [workTitle, setWorkTitle] = useState("");
  const [workText, setWorkText] = useState("");
  const [submissions, setSubmissions] = useState<WorkSub[]>([]);
  const [reviewing, setReviewing] = useState(false);

  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    fetch("/api/ai/doubt")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        const latest = d.conversations?.[0];
        if (latest) {
          setConversationId(latest.id);
          setMessages(latest.messagesJson || []);
        }
        if (d.activeProvider) setActiveProvider(d.activeProvider);
        if (d.freeApiGuide) setFreeApiGuide(d.freeApiGuide);
      })
      .catch(() => {});

    fetch("/api/ai/work-review")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setSubmissions(d.submissions || []))
      .catch(() => {});

    fetch("/api/analytics")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setAnalytics(d))
      .catch(() => {});
  }, [trackSlug]);

  async function askDoubt(messageText: string, action: "normal" | "simpler" | "practice" = "normal") {
    const cleaned = messageText.trim();
    if (!cleaned || sending) return;
    if (cleaned.length < 2) {
      setChatError("Please enter at least 2 characters.");
      return;
    }

    setChatError(null);
    setSending(true);
    const payloadImage = action === "normal" ? imageBase64 : null;
    if (action === "normal") {
      setLastQuestion(cleaned);
      setInput("");
      setImageBase64(null);
    }
    setMessages((prev) => [...prev, { role: "user", content: cleaned }]);

    try {
      const res = await fetch("/api/ai/doubt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: cleaned,
          action,
          conversationId,
          imageBase64: payloadImage || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChatError(data.error || "Could not get AI reply.");
        return;
      }
      if (data.conversationId) setConversationId(data.conversationId);
      if (data.activeProvider) setActiveProvider(data.activeProvider);
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch {
      setChatError("Network error reaching AI Doubt Coach. Please try again.");
    } finally {
      setSending(false);
    }
  }

  async function resetChat() {
    await fetch("/api/ai/doubt", { method: "DELETE" }).catch(() => {});
    setConversationId(undefined);
    setMessages([]);
    setLastQuestion("");
    setChatError(null);
    setActionToast("Started a fresh doubt chat!");
    setTimeout(() => setActionToast(null), 2000);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    if (!workTitle) setWorkTitle(file.name);
    setWorkText(text.slice(0, 8000));
  }

  async function submitWork(e: React.FormEvent) {
    e.preventDefault();
    setReviewing(true);
    try {
      const res = await fetch("/api/ai/work-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: workTitle, contentText: workText }),
      });
      const data = await res.json();
      if (res.ok && data.submission) {
        setSubmissions((prev) => [data.submission, ...prev]);
        setWorkTitle("");
        setWorkText("");
      }
    } finally {
      setReviewing(false);
    }
  }

  const providerLabel =
    activeProvider === "gemini"
      ? "Google Gemini Free"
      : activeProvider === "groq"
        ? "Groq Free Llama 3.3"
        : activeProvider === "openrouter"
          ? "OpenRouter Free"
          : "Built-in Live Web + Syllabus Coach (Zero Key Needed)";

  const prompts = SAMPLE_PROMPTS[trackSlug] || SAMPLE_PROMPTS.bcom;

  return (
    <div className="max-w-md md:max-w-4xl mx-auto space-y-4">
      {/* Highlighted Hero Header */}
      <div className="rounded-[26px] bg-gradient-to-r from-[#5B4CE0] via-[#7C6CF6] to-[#9A8DF8] p-4 sm:p-5 text-white shadow-md space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
            <Sparkles className="h-6 w-6 shrink-0" />
            <span>AI Doubt Coach ({trackSlug.toUpperCase()})</span>
          </h1>
          <span className="rounded-full bg-white/20 backdrop-blur px-3 py-1 text-[11px] font-bold">
            100% Free • {providerLabel}
          </span>
        </div>
        <p className="text-xs text-white/90 flex items-center gap-1.5 font-medium">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{DISCLAIMER}</span>
        </p>

        {/* Free API Keys Info Collapsible */}
        <div>
          <button
            type="button"
            onClick={() => setShowApiGuide((v) => !v)}
            className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-3 py-1 text-[11px] font-bold"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Want deeper AI photo/numerical solving? See Free APIs ($0)
            {showApiGuide ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          {showApiGuide && (
            <div className="mt-2.5 rounded-2xl bg-white text-slate-900 p-3.5 space-y-2 text-xs shadow-sm">
              <p className="font-extrabold text-slate-800">
                No paid subscriptions needed! You can add any ONE of these 100% free API keys to{" "}
                <code className="bg-slate-100 px-1.5 py-0.5 rounded">.env</code>:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {freeApiGuide.map((item) => (
                  <div
                    key={item.envVar}
                    className="rounded-xl border border-slate-200 p-2.5 flex flex-col justify-between gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#5B4CE0]">{item.name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          item.configured
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.configured ? "Active ✓" : "Optional"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">{item.freeTier}</p>
                    <div className="flex items-center justify-between pt-0.5">
                      <code className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded font-bold">
                        {item.envVar}
                      </code>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 underline"
                      >
                        Get Free Key <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setTab("doubt")}
          className={`h-10 px-4 rounded-full text-xs sm:text-sm font-bold shrink-0 ${
            tab === "doubt"
              ? "bg-[#7C6CF6] text-white shadow-xs"
              : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          }`}
        >
          Doubt Chat
        </button>
        <button
          type="button"
          onClick={() => setTab("work")}
          className={`h-10 px-4 rounded-full text-xs sm:text-sm font-bold shrink-0 ${
            tab === "work"
              ? "bg-[#7C6CF6] text-white shadow-xs"
              : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          }`}
        >
          Work Feedback
        </button>
        <button
          type="button"
          onClick={() => setTab("analytics")}
          className={`h-10 px-4 rounded-full text-xs sm:text-sm font-bold shrink-0 inline-flex items-center gap-1.5 ${
            tab === "analytics"
              ? "bg-[#7C6CF6] text-white shadow-xs"
              : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          Exam Analytics
        </button>
      </div>

      {tab === "doubt" && (
        <section className="rounded-[24px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-500">
              Ask any {trackSlug.toUpperCase()} concept, numerical, law, or lab doubt
            </span>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={resetChat}
                className="h-8 px-3 rounded-full border border-slate-200 dark:border-slate-700 text-[11px] font-bold inline-flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3 w-3" /> New Chat
              </button>
            )}
          </div>

          {/* Sample Prompt Pills */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {prompts.map((p) => (
              <button
                key={p}
                type="button"
                disabled={sending}
                onClick={() => askDoubt(p, "normal")}
                className="shrink-0 rounded-full bg-[#EFEAFE] dark:bg-violet-950/60 text-[#5B4CE0] dark:text-violet-200 px-3 py-1.5 text-xs font-bold hover:opacity-90"
              >
                ✨ {p}
              </button>
            ))}
          </div>

          <div className="space-y-3 md:max-h-[520px] md:overflow-y-auto scroll-touch pr-1">
            {messages.length === 0 ? (
              <div className="text-sm text-slate-500 py-8 text-center">
                Tap a quick doubt above or type your {trackSlug.toUpperCase()} question below!
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl p-3.5 text-sm whitespace-pre-wrap break-words ${
                    m.role === "user"
                      ? "bg-[#7C6CF6] text-white ml-6 sm:ml-12"
                      : "bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 mr-2 sm:mr-8 space-y-2.5"
                  }`}
                >
                  <div>{m.content}</div>
                  {m.role === "assistant" && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={async () => {
                          const title = (messages[idx - 1]?.content || "AI Study Note").slice(0, 75);
                          const r = await fetch("/api/personal-notes", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              title,
                              contentHtml: m.content,
                              sourceTag: "ai_doubt",
                            }),
                          });
                          if (r.ok) {
                            setActionToast("Saved reply to Notes!");
                            setTimeout(() => setActionToast(null), 2500);
                          }
                        }}
                        className="h-8 px-3 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <BookmarkPlus className="h-3.5 w-3.5 text-blue-600" /> Save to Notes
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const front = (messages[idx - 1]?.content || "Concept Prompt").slice(0, 200);
                          const r = await fetch("/api/flashcards", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              front,
                              back: m.content.slice(0, 1200),
                              sourceKind: "ai_doubt",
                            }),
                          });
                          if (r.ok) {
                            setActionToast("Created SM-2 Flashcard!");
                            setTimeout(() => setActionToast(null), 2500);
                          }
                        }}
                        className="h-8 px-3 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <Layers className="h-3.5 w-3.5 text-[#7C6CF6]" /> Make Flashcard
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {messages.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={sending}
                onClick={() => askDoubt(lastQuestion || "Explain my last question simpler", "simpler")}
                className="h-9 px-3.5 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Explain simpler
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() =>
                  askDoubt(lastQuestion || "Give me a practice question on my last topic", "practice")
                }
                className="h-9 px-3.5 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Give me a practice question
              </button>
            </div>
          )}

          {chatError && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300">
              {chatError}
            </div>
          )}
          {actionToast && (
            <p className="text-xs font-bold text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2">
              {actionToast}
            </p>
          )}
          {imageBase64 && (
            <div className="flex items-center justify-between text-xs bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 font-bold">
              <span>Problem image ready ✓</span>
              <button type="button" onClick={() => setImageBase64(null)} className="text-rose-600">
                Remove
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askDoubt(input, "normal");
            }}
            className="flex items-center gap-2"
          >
            <label
              className="h-11 w-11 rounded-2xl border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0 hover:bg-slate-50 dark:hover:bg-slate-800"
              title="Attach problem photo/screenshot"
            >
              <ImagePlus className="h-4 w-4 text-slate-500" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const compressed = await compressImageToDataUrl(file);
                    setImageBase64(compressed);
                  } catch {
                    setChatError("Could not process attached image.");
                  }
                }}
              />
            </label>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask ${trackSlug.toUpperCase()} doubt...`}
              className="min-w-0 flex-1 h-11 rounded-2xl border border-slate-200 dark:border-slate-700 bg-transparent px-3.5 text-sm"
            />
            <button
              type="submit"
              disabled={sending}
              className="h-11 px-4 rounded-2xl bg-[#7C6CF6] hover:bg-[#5B4CE0] text-white font-bold text-sm inline-flex items-center gap-1.5 shrink-0"
            >
              <Send className="h-4 w-4" />
              <span>{sending ? "..." : "Ask"}</span>
            </button>
          </form>
        </section>
      )}

      {tab === "work" && (
        <div className="space-y-4">
          <form
            onSubmit={submitWork}
            className="rounded-[24px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3"
          >
            <h2 className="font-bold text-base">Submit Practice Answer or Lab File for Review</h2>
            <input
              type="text"
              required
              value={workTitle}
              onChange={(e) => setWorkTitle(e.target.value)}
              placeholder="Title (e.g. Final Accounts Problem 3 or Titration Lab Report)"
              className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
            <textarea
              required
              rows={5}
              value={workText}
              onChange={(e) => setWorkText(e.target.value)}
              placeholder="Paste your journal entries, assignment answer, or lab practical observation text..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex h-10 px-3 items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">
                <Upload className="h-4 w-4" />
                Upload .txt / .md / .csv
                <input
                  type="file"
                  accept=".txt,.md,.csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              <button
                type="submit"
                disabled={reviewing}
                className="h-11 px-5 rounded-xl bg-[#7C6CF6] hover:bg-[#5B4CE0] text-white text-sm font-bold"
              >
                {reviewing ? "Reviewing..." : "Get AI Feedback (+15 XP)"}
              </button>
            </div>
          </form>

          {submissions.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-2"
            >
              <h3 className="font-bold text-base">{s.title}</h3>
              {s.aiFeedbackJson?.overallNote && (
                <p className="text-xs text-slate-500">{s.aiFeedbackJson.overallNote}</p>
              )}
              {s.aiFeedbackJson?.mistakes?.length ? (
                <div className="text-sm">
                  <strong className="text-red-600">Mistakes / Gaps:</strong>
                  <ul className="list-disc pl-5 mt-1">
                    {s.aiFeedbackJson.mistakes.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {s.aiFeedbackJson?.improvements?.length ? (
                <div className="text-sm">
                  <strong className="text-blue-600">Suggestions:</strong>
                  <ul className="list-disc pl-5 mt-1">
                    {s.aiFeedbackJson.improvements.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {tab === "analytics" && analytics && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-4 text-center">
              <p className="text-[11px] sm:text-xs text-slate-500">Tests Done</p>
              <p className="text-xl sm:text-2xl font-black mt-1 tabular-nums">
                {analytics.timeManagement.testsCompleted}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-4 text-center">
              <p className="text-[11px] sm:text-xs text-slate-500">Solved</p>
              <p className="text-xl sm:text-2xl font-black mt-1 tabular-nums">
                {analytics.timeManagement.totalQuestionsAnswered}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-4 text-center">
              <p className="text-[11px] sm:text-xs text-slate-500">Avg Time/Q</p>
              <p className="text-xl sm:text-2xl font-black mt-1 tabular-nums">
                {analytics.timeManagement.avgTimePerQuestionSec}s
              </p>
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
            <h2 className="font-bold text-base mb-3">Score Trend Across Tests</h2>
            {analytics.scoreTrend.length === 0 ? (
              <p className="text-sm text-slate-500">Complete a mock test to plot your trend.</p>
            ) : (
              <div className="flex items-end gap-2 h-40 pt-4">
                {analytics.scoreTrend.map((pt) => (
                  <div key={pt.id} className="flex-1 flex flex-col items-center gap-1 h-full justify-end min-w-0">
                    <span className="text-[11px] font-bold">{pt.accuracy}%</span>
                    <div
                      className="w-full max-w-10 rounded-t-lg bg-[#7C6CF6]"
                      style={{ height: `${Math.max(8, pt.accuracy)}%` }}
                      title={`${pt.title}: ${pt.accuracy}%`}
                    />
                    <span className="text-[10px] text-slate-500 truncate max-w-full">{pt.label}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
            <h2 className="font-bold text-base mb-3">Topic Mastery & Pacing</h2>
            <div className="space-y-3">
              {analytics.topicMastery.map((t) => (
                <div key={t.topicName}>
                  <div className="flex justify-between gap-2 text-xs mb-1">
                    <span className="font-semibold truncate">{t.topicName}</span>
                    <span className="shrink-0 tabular-nums">
                      {t.accuracy}% • {t.avgTimeSec}s/Q
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full ${
                        t.accuracy >= 70 ? "bg-green-600" : t.accuracy >= 45 ? "bg-amber-500" : "bg-red-500"
                      }`}
                      style={{ width: `${t.accuracy}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
