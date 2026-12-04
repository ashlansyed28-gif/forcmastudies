"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Edit2 } from "lucide-react";

interface AdminData {
  tracks: Array<{ id: number; slug: string; name: string }>;
  subjects: Array<{ id: number; trackId: number; semester: number; name: string }>;
  topics: Array<{ id: number; subjectId: number; name: string; orderIndex: number }>;
  questions: Array<{
    id: number;
    trackId: number;
    subjectId: number;
    topicId: number;
    text: string;
    optionsJson: string[];
    correctIndex: number;
    explanation: string;
    difficulty: string;
    yearTag: string;
    frequencyCount: number;
  }>;
  notes: Array<{
    id: number;
    trackId: number;
    subjectId: number;
    semester: number;
    title: string;
    description: string;
    contentMarkdown: string;
    isPaper: boolean;
    yearTag: string | null;
  }>;
  lessons: Array<{
    id: number;
    trackId: number;
    subjectId: number;
    topicId: number;
    title: string;
    summary: string;
    durationMins: number;
  }>;
  roadmaps: Array<{
    id: number;
    trackId: number;
    title: string;
    summary: string;
  }>;
  analytics: {
    totalUsers: number;
    totalAttempts: number;
    avgAccuracy: number;
  };
}

interface LiveEngineData {
  reviewQueue: Array<{
    id: number;
    trackSlug: string;
    subjectName: string;
    topicName: string;
    questionType: string;
    questionText: string;
    optionsJson: string[];
    correctAnswer: string;
    explanation: string;
    topperTip: string;
    sourceUrl: string;
    sourceName: string;
    asOfDate: string;
    effectiveDate: string | null;
    confidence: number;
    verifierPassed: boolean;
    verifierNotes: string | null;
    numericalVerified: boolean;
    similarityScore: number;
    status: string;
    autoPublished: boolean;
  }>;
  sources: Array<{
    id: number;
    name: string;
    domain: string;
    url: string;
    trackSlug: string;
    isWhitelisted: boolean;
  }>;
  jobs: Array<{
    id: number;
    jobType: string;
    trackSlug: string;
    status: string;
    itemsGenerated: number;
    itemsApproved: number;
    itemsRejected: number;
    estimatedCostUsd: number;
    errorMessage: string | null;
    startedAt: string;
  }>;
  reportedQuestions: Array<{
    id: number;
    text: string;
    reportCount: number;
    disputeRate: number;
    isOutdated: boolean;
    isActive: boolean;
  }>;
  topics: Array<{ id: number; name: string }>;
  costStats: { todaySpendUsd: number; dailyCapUsd: number };
}

export function AdminClient() {
  const [data, setData] = useState<AdminData | null>(null);
  const [liveData, setLiveData] = useState<LiveEngineData | null>(null);
  const [tab, setTab] = useState<
    "questions" | "topics" | "notes" | "lessons" | "roadmaps" | "live_engine"
  >("live_engine");
  const [status, setStatus] = useState<string | null>(null);

  // Live Engine job form
  const [jobTrack, setJobTrack] = useState<"bcom" | "bsc" | "cma">("cma");
  const [jobType, setJobType] = useState<"weekly_refresh" | "event_alert" | "daily_concept">(
    "weekly_refresh"
  );
  const [jobUrl, setJobUrl] = useState("https://icmai.in/students/Syllabus.php");
  const [jobFact, setJobFact] = useState(
    "ICMAI Cost Accounting: EOQ = sqrt(2AO/C), where A = annual demand, O = ordering cost per order, C = carrying cost per unit p.a."
  );
  const [jobEffectiveDate, setJobEffectiveDate] = useState("");
  const [reverifyTopicId, setReverifyTopicId] = useState<number>(1);
  const [outdatedKeyword, setOutdatedKeyword] = useState("");
  const [editGenId, setEditGenId] = useState<number | null>(null);
  const [editGenText, setEditGenText] = useState("");
  const [editGenExpl, setEditGenExpl] = useState("");

  // Question form
  const [qEditId, setQEditId] = useState<number | null>(null);
  const [qTrackId, setQTrackId] = useState<number>(1);
  const [qSubjectId, setQSubjectId] = useState<number>(1);
  const [qTopicId, setQTopicId] = useState<number>(1);
  const [qText, setQText] = useState("");
  const [qOpts, setQOpts] = useState(["", "", "", ""]);
  const [qCorrect, setQCorrect] = useState(0);
  const [qExplanation, setQExplanation] = useState("");
  const [qDiff, setQDiff] = useState<"easy" | "medium" | "hard">("medium");
  const [qYear, setQYear] = useState("2024");
  const [qFreq, setQFreq] = useState(1);

  // Topic form
  const [tSubjectId, setTSubjectId] = useState<number>(1);
  const [tName, setTName] = useState("");

  // Note form
  const [nTrackId, setNTrackId] = useState<number>(1);
  const [nSubjectId, setNSubjectId] = useState<number>(1);
  const [nSemester, setNSemester] = useState(1);
  const [nTitle, setNTitle] = useState("");
  const [nDesc, setNDesc] = useState("");
  const [nBody, setNBody] = useState("");
  const [nIsPaper, setNIsPaper] = useState(false);
  const [nYear, setNYear] = useState("2024");

  async function load() {
    const [res, liveRes] = await Promise.all([
      fetch("/api/admin"),
      fetch("/api/admin/live-engine"),
    ]);
    if (res.ok) {
      const json: AdminData = await res.json();
      setData(json);
      if (json.tracks[0]) {
        setQTrackId((prev) => prev || json.tracks[0].id);
        setNTrackId((prev) => prev || json.tracks[0].id);
      }
      if (json.subjects[0]) {
        setQSubjectId((prev) => prev || json.subjects[0].id);
        setTSubjectId((prev) => prev || json.subjects[0].id);
        setNSubjectId((prev) => prev || json.subjects[0].id);
      }
      if (json.topics[0]) {
        setQTopicId((prev) => prev || json.topics[0].id);
        setReverifyTopicId((prev) => prev || json.topics[0].id);
      }
    }
    if (liveRes.ok) {
      setLiveData(await liveRes.json());
    }
  }

  async function callLiveAction(payload: Record<string, unknown>, okMessage: string) {
    setStatus(null);
    const res = await fetch("/api/admin/live-engine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setStatus(json.error || "Live engine action failed");
      return;
    }
    setStatus(okMessage);
    load();
  }

  useEffect(() => {
    load();
  }, []);

  async function saveQuestion(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    const res = await fetch("/api/admin/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: qEditId ?? undefined,
        trackId: qTrackId,
        subjectId: qSubjectId,
        topicId: qTopicId,
        text: qText,
        options: qOpts,
        correctIndex: qCorrect,
        explanation: qExplanation,
        difficulty: qDiff,
        yearTag: qYear,
        frequencyCount: qFreq,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setStatus(json.error || "Failed to save question");
      return;
    }
    setQEditId(null);
    setQText("");
    setQOpts(["", "", "", ""]);
    setQExplanation("");
    setStatus("Question saved!");
    load();
  }

  async function deleteQuestion(id: number) {
    await fetch(`/api/admin/questions?id=${id}`, { method: "DELETE" });
    load();
  }

  async function saveTopic(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/topics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subjectId: tSubjectId, name: tName }),
    });
    if (res.ok) {
      setTName("");
      setStatus("Topic added!");
      load();
    }
  }

  async function saveNote(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trackId: nTrackId,
        subjectId: nSubjectId,
        semester: nSemester,
        title: nTitle,
        description: nDesc,
        contentMarkdown: nBody,
        isPaper: nIsPaper,
        yearTag: nYear,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setStatus(json.error || "Failed to save note");
      return;
    }
    setNTitle("");
    setNDesc("");
    setNBody("");
    setStatus("Note published!");
    load();
  }

  async function deleteNote(id: number) {
    await fetch(`/api/admin/notes?id=${id}`, { method: "DELETE" });
    load();
  }

  if (!data) return <p className="text-sm text-slate-500">Loading admin console...</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Admin Content Console</h1>
        <p className="text-sm text-slate-500">
          Role-protected server-side. Aggregate anonymous stats only.
        </p>
      </div>

      {/* Anonymous Aggregate Analytics */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Registered Accounts</p>
          <p className="text-2xl font-black mt-1">{data.analytics.totalUsers}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Mock Test Attempts</p>
          <p className="text-2xl font-black mt-1">{data.analytics.totalAttempts}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Avg Test Accuracy</p>
          <p className="text-2xl font-black mt-1">{data.analytics.avgAccuracy}%</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(["live_engine", "questions", "topics", "notes", "lessons", "roadmaps"] as const).map(
          (t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`h-10 px-4 rounded-xl text-sm font-semibold capitalize ${
                tab === t
                  ? "bg-[#7C6CF6] text-white"
                  : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              }`}
            >
              {t === "live_engine" ? "Live Content Engine" : t}
            </button>
          )
        )}
      </div>

      {status && (
        <p className="rounded-xl bg-green-50 dark:bg-green-950/40 p-3 text-sm font-semibold text-green-700 dark:text-green-300">
          {status}
        </p>
      )}

      {tab === "live_engine" && liveData && (
        <div className="space-y-6">
          {/* Cost & Queue Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500">Pending Review</p>
              <p className="text-2xl font-black mt-1">
                {liveData.reviewQueue.filter((q) => q.status === "pending").length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500">Today AI Spend / Cap</p>
              <p className="text-xl font-black mt-1">
                ${liveData.costStats.todaySpendUsd} / ${liveData.costStats.dailyCapUsd}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500">Whitelisted Sources</p>
              <p className="text-2xl font-black mt-1">{liveData.sources.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500">Reported / Outdated</p>
              <p className="text-2xl font-black mt-1">{liveData.reportedQuestions.length}</p>
            </div>
          </div>

          {/* Job Runner + Rule Diff/Archive + Topic Re-verify */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="font-bold text-base">Run Live Content Pipeline Job</h2>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={jobTrack}
                  onChange={(e) => setJobTrack(e.target.value as typeof jobTrack)}
                  className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                >
                  <option value="cma">CMA (ICMAI)</option>
                  <option value="bcom">BCom</option>
                  <option value="bsc">BSc</option>
                </select>
                <select
                  value={jobType}
                  onChange={(e) => setJobType(e.target.value as typeof jobType)}
                  className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                >
                  <option value="weekly_refresh">Weekly Topic Refresh</option>
                  <option value="event_alert">Event Change Alert</option>
                  <option value="daily_concept">Daily Concept</option>
                </select>
              </div>
              <input
                type="url"
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                placeholder="Whitelisted official source URL..."
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
              />
              <input
                type="date"
                value={jobEffectiveDate}
                onChange={(e) => setJobEffectiveDate(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
              />
              <textarea
                rows={3}
                value={jobFact}
                onChange={(e) => setJobFact(e.target.value)}
                placeholder="Verified source facts..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-sm"
              />
              <button
                type="button"
                onClick={() =>
                  callLiveAction(
                    {
                      action: "run_job",
                      trackSlug: jobTrack,
                      jobType,
                      sourceUrl: jobUrl,
                      sourceFact: jobFact,
                      effectiveDate: jobEffectiveDate || undefined,
                    },
                    "Live pipeline job completed! Check Review Queue & Job Logs."
                  )
                }
                className="h-10 px-4 rounded-xl bg-[#7C6CF6] text-white text-sm font-bold"
              >
                Generate, Verify & Deduplicate
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div>
                <h2 className="font-bold text-base mb-2">Re-verify All Questions on Topic</h2>
                <div className="flex gap-2">
                  <select
                    value={reverifyTopicId}
                    onChange={(e) => setReverifyTopicId(Number(e.target.value))}
                    className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                  >
                    {liveData.topics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      callLiveAction(
                        { action: "reverify_topic", topicId: reverifyTopicId },
                        "Re-verification pass finished for selected topic."
                      )
                    }
                    className="h-10 px-4 rounded-xl bg-slate-900 text-white text-xs font-bold shrink-0"
                  >
                    Re-verify Topic
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <h2 className="font-bold text-base mb-2">Archive Outdated Rule Questions</h2>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={outdatedKeyword}
                    onChange={(e) => setOutdatedKeyword(e.target.value)}
                    placeholder="Keyword (e.g. CRA-4 or 182 days)"
                    className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      callLiveAction(
                        {
                          action: "mark_outdated",
                          trackSlug: jobTrack,
                          keyword: outdatedKeyword,
                          reason: "Superseded by official rule update",
                        },
                        "Archived matching questions as Outdated."
                      )
                    }
                    className="h-10 px-4 rounded-xl bg-amber-600 text-white text-xs font-bold shrink-0"
                  >
                    Mark Outdated
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Review Queue */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-bold text-base">AI Review Queue (Topper Mentor Output)</h2>
            {liveData.reviewQueue.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold uppercase text-[#5B4CE0]">
                    {item.trackSlug} • {item.topicName} • {item.status}
                  </span>
                  <span className="text-slate-500">
                    Conf: {item.confidence} • Verifier: {item.verifierPassed ? "PASS ✓" : "FLAGGED"} • Sim:{" "}
                    {item.similarityScore}
                  </span>
                </div>
                <p className="font-semibold text-sm">{item.questionText}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Answer: <strong>{item.correctAnswer}</strong> | Tip: {item.topperTip}
                </p>
                {item.verifierNotes && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    Verifier: {item.verifierNotes}
                  </p>
                )}

                {editGenId === item.id ? (
                  <div className="space-y-2 pt-2">
                    <textarea
                      rows={2}
                      value={editGenText}
                      onChange={(e) => setEditGenText(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 p-2 text-xs"
                    />
                    <textarea
                      rows={2}
                      value={editGenExpl}
                      onChange={(e) => setEditGenExpl(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 p-2 text-xs"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          callLiveAction(
                            {
                              action: "edit_approve",
                              generatedQuestionId: item.id,
                              questionText: editGenText,
                              explanation: editGenExpl,
                            },
                            "Edited & published to Question Bank!"
                          );
                          setEditGenId(null);
                        }}
                        className="h-8 px-3 rounded-lg bg-green-600 text-white text-xs font-bold"
                      >
                        Save & Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditGenId(null)}
                        className="h-8 px-3 rounded-lg border text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  item.status === "pending" && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          callLiveAction(
                            { action: "approve", generatedQuestionId: item.id },
                            "Question approved & published!"
                          )
                        }
                        className="h-8 px-3 rounded-lg bg-green-600 text-white text-xs font-bold"
                      >
                        Approve & Publish
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditGenId(item.id);
                          setEditGenText(item.questionText);
                          setEditGenExpl(item.explanation);
                        }}
                        className="h-8 px-3 rounded-lg border border-slate-300 text-xs font-semibold"
                      >
                        Edit Before Publish
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          callLiveAction(
                            { action: "reject", generatedQuestionId: item.id },
                            "Question rejected."
                          )
                        }
                        className="h-8 px-3 rounded-lg bg-rose-600 text-white text-xs font-bold"
                      >
                        Reject
                      </button>
                    </div>
                  )
                )}
              </div>
            ))}
          </section>

          {/* Source Viewer + Job Logs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h2 className="font-bold text-base mb-3">Whitelisted Official Sources</h2>
              <ul className="space-y-2 text-xs">
                {liveData.sources.map((s) => (
                  <li key={s.id} className="flex justify-between gap-2">
                    <span className="font-semibold">{s.name}</span>
                    <span className="text-slate-400">{s.domain}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h2 className="font-bold text-base mb-3">Recent Pipeline Job Logs</h2>
              <ul className="space-y-2 text-xs">
                {liveData.jobs.slice(0, 6).map((j) => (
                  <li key={j.id} className="flex justify-between gap-2">
                    <span>
                      <strong>{j.jobType}</strong> ({j.trackSlug}) — {j.status}
                    </span>
                    <span className="text-slate-500">
                      Gen:{j.itemsGenerated} App:{j.itemsApproved} ${j.estimatedCostUsd}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      {tab === "questions" && (
        <div className="space-y-5">
          <form
            onSubmit={saveQuestion}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h2 className="font-bold text-base">
              {qEditId ? `Edit Question #${qEditId}` : "Add New Question"}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={qTrackId}
                onChange={(e) => setQTrackId(Number(e.target.value))}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {data.tracks.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.name}
                  </option>
                ))}
              </select>
              <select
                value={qSubjectId}
                onChange={(e) => setQSubjectId(Number(e.target.value))}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {data.subjects
                  .filter((s) => s.trackId === qTrackId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
              <select
                value={qTopicId}
                onChange={(e) => setQTopicId(Number(e.target.value))}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {data.topics
                  .filter((t) => t.subjectId === qSubjectId)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
              </select>
            </div>

            <textarea
              required
              rows={2}
              value={qText}
              onChange={(e) => setQText(e.target.value)}
              placeholder="Question text..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-sm"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {qOpts.map((opt, idx) => (
                <input
                  key={idx}
                  required
                  value={opt}
                  onChange={(e) =>
                    setQOpts((prev) => prev.map((o, i) => (i === idx ? e.target.value : o)))
                  }
                  placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                  className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
                />
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <select
                value={qCorrect}
                onChange={(e) => setQCorrect(Number(e.target.value))}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {[0, 1, 2, 3].map((i) => (
                  <option key={i} value={i}>
                    Correct: {String.fromCharCode(65 + i)}
                  </option>
                ))}
              </select>
              <select
                value={qDiff}
                onChange={(e) => setQDiff(e.target.value as typeof qDiff)}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
              <input
                type="text"
                value={qYear}
                onChange={(e) => setQYear(e.target.value)}
                placeholder="Year Tag (2024)"
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
              />
              <input
                type="number"
                min={1}
                value={qFreq}
                onChange={(e) => setQFreq(Number(e.target.value))}
                placeholder="Freq count"
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
              />
            </div>

            <textarea
              required
              rows={2}
              value={qExplanation}
              onChange={(e) => setQExplanation(e.target.value)}
              placeholder="Step-by-step explanation..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-sm"
            />

            <button
              type="submit"
              className="h-10 px-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 text-white text-sm font-bold"
            >
              <Plus className="h-4 w-4" />
              {qEditId ? "Update Question" : "Add Question"}
            </button>
          </form>

          <div className="space-y-2">
            {data.questions.slice(0, 20).map((q) => (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{q.text}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    #{q.id} • {q.difficulty} • {q.yearTag} • Freq: {q.frequencyCount}x
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setQEditId(q.id);
                      setQTrackId(q.trackId);
                      setQSubjectId(q.subjectId);
                      setQTopicId(q.topicId);
                      setQText(q.text);
                      setQOpts(q.optionsJson);
                      setQCorrect(q.correctIndex);
                      setQExplanation(q.explanation);
                      setQDiff(q.difficulty as typeof qDiff);
                      setQYear(q.yearTag);
                      setQFreq(q.frequencyCount);
                    }}
                    className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteQuestion(q.id)}
                    className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "topics" && (
        <div className="space-y-4">
          <form
            onSubmit={saveTopic}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row gap-3"
          >
            <select
              value={tSubjectId}
              onChange={(e) => setTSubjectId(Number(e.target.value))}
              className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={tName}
              onChange={(e) => setTName(e.target.value)}
              placeholder="New topic name..."
              className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
            <button
              type="submit"
              className="h-10 px-4 rounded-xl bg-blue-600 text-white text-sm font-bold"
            >
              Add Topic
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {data.topics.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-sm font-medium"
              >
                {t.name}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "notes" && (
        <div className="space-y-4">
          <form
            onSubmit={saveNote}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h2 className="font-bold text-base">Upload Note or Model Paper</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                value={nTrackId}
                onChange={(e) => setNTrackId(Number(e.target.value))}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {data.tracks.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.name}
                  </option>
                ))}
              </select>
              <select
                value={nSubjectId}
                onChange={(e) => setNSubjectId(Number(e.target.value))}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {data.subjects
                  .filter((s) => s.trackId === nTrackId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
              <select
                value={nSemester}
                onChange={(e) => setNSemester(Number(e.target.value))}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {[1, 2, 3, 4, 5, 6].map((s) => (
                  <option key={s} value={s}>
                    Sem {s}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={nYear}
                onChange={(e) => setNYear(e.target.value)}
                placeholder="Year (2024)"
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
              />
            </div>

            <input
              type="text"
              required
              value={nTitle}
              onChange={(e) => setNTitle(e.target.value)}
              placeholder="Note / Paper title..."
              className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
            <input
              type="text"
              value={nDesc}
              onChange={(e) => setNDesc(e.target.value)}
              placeholder="Short description..."
              className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
            <textarea
              required
              rows={4}
              value={nBody}
              onChange={(e) => setNBody(e.target.value)}
              placeholder="Markdown note content..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-sm"
            />
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={nIsPaper}
                onChange={(e) => setNIsPaper(e.target.checked)}
              />
              Mark as Previous-Year / Model Question Paper
            </label>
            <div>
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-blue-600 text-white text-sm font-bold"
              >
                Publish Note
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {data.notes.map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex items-center justify-between"
              >
                <div>
                  <p className="font-semibold text-sm">{n.title}</p>
                  <p className="text-xs text-slate-500">
                    Sem {n.semester} {n.isPaper ? `• Paper ${n.yearTag || ""}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteNote(n.id)}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "lessons" && (
        <div className="space-y-3">
          {data.lessons.map((l) => (
            <div
              key={l.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
            >
              <p className="font-bold text-sm">{l.title}</p>
              <p className="text-xs text-slate-500 mt-1">
                {l.summary} ({l.durationMins} mins)
              </p>
            </div>
          ))}
        </div>
      )}

      {tab === "roadmaps" && (
        <div className="space-y-3">
          {data.roadmaps.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
            >
              <p className="font-bold text-sm">{r.title}</p>
              <p className="text-xs text-slate-500 mt-1">{r.summary}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
