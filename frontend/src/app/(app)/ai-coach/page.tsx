"use client";

import React, { useEffect, useState } from "react";
import { Sparkles, Send, Upload, BarChart3, AlertCircle, ImagePlus, BookmarkPlus, Layers } from "lucide-react";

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

const DISCLAIMER = "AI can make mistakes. Check important answers with your textbook or teacher.";

export default function AiCoachPage() {
  const [tab, setTab] = useState<"doubt" | "work" | "analytics">("doubt");

  // Doubt chat state
  const [conversationId, setConversationId] = useState<number | undefined>(undefined);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [lastQuestion, setLastQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Work review state
  const [workTitle, setWorkTitle] = useState("");
  const [workText, setWorkText] = useState("");
  const [submissions, setSubmissions] = useState<WorkSub[]>([]);
  const [reviewing, setReviewing] = useState(false);

  // Analytics state
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    fetch("/api/ai/doubt")
      .then((r) => r.json())
      .then((d) => {
        const latest = d.conversations?.[0];
        if (latest) {
          setConversationId(latest.id);
          setMessages(latest.messagesJson || []);
        }
      });

    fetch("/api/ai/work-review")
      .then((r) => r.json())
      .then((d) => setSubmissions(d.submissions || []));

    fetch("/api/analytics")
      .then((r) => r.json())
      .then((d) => setAnalytics(d));
  }, []);

  async function askDoubt(messageText: string, action: "normal" | "simpler" | "practice" = "normal") {
    if (!messageText.trim() || sending) return;
    setChatError(null);
    setSending(true);
    const payloadImage = action === "normal" ? imageBase64 : null;
    if (action === "normal") {
      setLastQuestion(messageText);
      setInput("");
      setImageBase64(null);
    }
    setMessages((prev) => [...prev, { role: "user", content: messageText }]);

    try {
      const res = await fetch("/api/ai/doubt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: messageText,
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
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch {
      setChatError("Network error reaching AI coach.");
    } finally {
      setSending(false);
    }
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-blue-600" />
          AI Study Coach & Analytics
        </h1>
        <p className="text-xs text-amber-700 dark:text-amber-300 mt-1 flex items-center gap-1.5 font-medium">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {DISCLAIMER}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("doubt")}
          className={`h-10 px-4 rounded-xl text-sm font-semibold ${
            tab === "doubt"
              ? "bg-blue-600 text-white"
              : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          }`}
        >
          Doubt Chat
        </button>
        <button
          type="button"
          onClick={() => setTab("work")}
          className={`h-10 px-4 rounded-xl text-sm font-semibold ${
            tab === "work"
              ? "bg-blue-600 text-white"
              : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          }`}
        >
          Work Feedback
        </button>
        <button
          type="button"
          onClick={() => setTab("analytics")}
          className={`h-10 px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 ${
            tab === "analytics"
              ? "bg-blue-600 text-white"
              : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          Exam Analytics
        </button>
      </div>

      {tab === "doubt" && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <div className="text-sm text-slate-500 py-6 text-center">
                Ask any BCom (journal entry, GST, Excel) or BSc (physics, chemistry, formula, lab)
                doubt!
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-3.5 text-sm whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-blue-600 text-white ml-8"
                      : "bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 mr-4 space-y-2"
                  }`}
                >
                  <div>{m.content}</div>
                  {m.role === "assistant" && (
                    <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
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
                        className="h-7 px-2.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <BookmarkPlus className="h-3 w-3 text-blue-600" /> Save to Notes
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
                        className="h-7 px-2.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <Layers className="h-3 w-3 text-[#7C6CF6]" /> Make Flashcard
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
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Explain simpler
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() =>
                  askDoubt(lastQuestion || "Give me a practice question on my last topic", "practice")
                }
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Give me a practice question
              </button>
            </div>
          )}

          {chatError && <p className="text-sm text-red-600">{chatError}</p>}
          {actionToast && (
            <p className="text-xs font-bold text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2">
              {actionToast}
            </p>
          )}
          {imageBase64 && (
            <div className="flex items-center justify-between text-xs bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-1.5 font-bold">
              <span>Problem image attached ✓</span>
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
            className="flex gap-2"
          >
            <label
              className="h-11 w-11 rounded-xl border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0 hover:bg-slate-50 dark:hover:bg-slate-800"
              title="Attach problem photo/screenshot"
            >
              <ImagePlus className="h-4 w-4 text-slate-500" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => setImageBase64(String(reader.result || ""));
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask your doubt (e.g. How is IGST adjusted against CGST?)"
              className="flex-1 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3.5 text-sm"
            />
            <button
              type="submit"
              disabled={sending}
              className="h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm inline-flex items-center gap-1.5"
            >
              <Send className="h-4 w-4" />
              {sending ? "..." : "Ask"}
            </button>
          </form>
        </section>
      )}

      {tab === "work" && (
        <div className="space-y-4">
          <form
            onSubmit={submitWork}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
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
                className="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
              >
                {reviewing ? "Reviewing..." : "Get AI Feedback (+15 XP)"}
              </button>
            </div>
          </form>

          {submissions.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2"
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
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-center">
              <p className="text-xs text-slate-500">Tests Completed</p>
              <p className="text-2xl font-black mt-1">{analytics.timeManagement.testsCompleted}</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-center">
              <p className="text-xs text-slate-500">Questions Solved</p>
              <p className="text-2xl font-black mt-1">
                {analytics.timeManagement.totalQuestionsAnswered}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-center">
              <p className="text-xs text-slate-500">Avg Time / Q</p>
              <p className="text-2xl font-black mt-1">
                {analytics.timeManagement.avgTimePerQuestionSec}s
              </p>
            </div>
          </div>

          {/* Score Trend Bar Chart */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="font-bold text-base mb-3">Score Trend Across Tests</h2>
            {analytics.scoreTrend.length === 0 ? (
              <p className="text-sm text-slate-500">Complete a mock test to plot your trend.</p>
            ) : (
              <div className="flex items-end gap-2 h-40 pt-4">
                {analytics.scoreTrend.map((pt) => (
                  <div key={pt.id} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                    <span className="text-[11px] font-bold">{pt.accuracy}%</span>
                    <div
                      className="w-full max-w-10 rounded-t-lg bg-blue-600"
                      style={{ height: `${Math.max(8, pt.accuracy)}%` }}
                      title={`${pt.title}: ${pt.accuracy}%`}
                    />
                    <span className="text-[10px] text-slate-500 truncate max-w-full">{pt.label}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Topic Mastery */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="font-bold text-base mb-3">Topic Mastery & Pacing</h2>
            <div className="space-y-3">
              {analytics.topicMastery.map((t) => (
                <div key={t.topicName}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold">{t.topicName}</span>
                    <span>
                      {t.accuracy}% • avg {t.avgTimeSec}s/Q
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
