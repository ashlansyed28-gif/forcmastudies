"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { X, Plus, Bell } from "lucide-react";

export type CourseSlug = "bcom" | "bsc" | "cma";

export interface CourseContextValue {
  trackSlug: CourseSlug;
  semester: number;
  fontSizeScale: "normal" | "large" | "xl";
  unreadNotifications: number;
  setFontSizeScale: (scale: "normal" | "large" | "xl") => Promise<void>;
  switchCourse: (newTrack: CourseSlug, semester?: number) => Promise<boolean>;
  openQuickTask: (prefill?: {
    title?: string;
    subjectId?: number;
    topicId?: number;
    sourceType?: string;
  }) => void;
  refreshUnreadCount: () => Promise<void>;
}

const CourseContext = createContext<CourseContextValue | null>(null);

export function useCourse(): CourseContextValue {
  const ctx = useContext(CourseContext);
  if (!ctx) {
    return {
      trackSlug: "bcom",
      semester: 1,
      fontSizeScale: "normal",
      unreadNotifications: 0,
      setFontSizeScale: async () => {},
      switchCourse: async () => false,
      openQuickTask: () => {},
      refreshUnreadCount: async () => {},
    };
  }
  return ctx;
}

export function CourseProvider({
  initialTrackSlug,
  initialSemester = 1,
  initialFontSizeScale = "normal",
  children,
}: {
  initialTrackSlug: CourseSlug;
  initialSemester?: number;
  initialFontSizeScale?: "normal" | "large" | "xl";
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [trackSlug, setTrackSlug] = useState<CourseSlug>(initialTrackSlug);
  const [semester, setSemester] = useState(initialSemester);
  const [fontSizeScale, setFontSizeScaleState] = useState<"normal" | "large" | "xl">(
    initialFontSizeScale
  );
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  // Global Quick-Add Task modal available on every screen
  const [quickTaskOpen, setQuickTaskOpen] = useState(false);
  const [qtTitle, setQtTitle] = useState("");
  const [qtNotes, setQtNotes] = useState("");
  const [qtPriority, setQtPriority] = useState<"low" | "medium" | "high">("medium");
  const [qtRepeat, setQtRepeat] = useState<"none" | "daily" | "weekly">("none");
  const [qtRemindMins, setQtRemindMins] = useState<number>(10);
  const [qtDueLocal, setQtDueLocal] = useState("");
  const [qtSubjectId, setQtSubjectId] = useState<number | undefined>();
  const [qtTopicId, setQtTopicId] = useState<number | undefined>();
  const [qtSourceType, setQtSourceType] = useState("manual");
  const [qtSaving, setQtSaving] = useState(false);
  const [qtSavedToast, setQtSavedToast] = useState<string | null>(null);

  useEffect(() => {
    setTrackSlug(initialTrackSlug);
  }, [initialTrackSlug]);

  useEffect(() => {
    const root = document.documentElement;
    if (fontSizeScale === "large") {
      root.style.fontSize = "17.5px";
    } else if (fontSizeScale === "xl") {
      root.style.fontSize = "19px";
    } else {
      root.style.fontSize = "";
    }
  }, [fontSizeScale]);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?unreadOnly=true");
      if (!res.ok) return;
      const data = await res.json();
      setUnreadNotifications(data.unreadCount ?? 0);
    } catch {
      // ignore background poll failures
    }
  }, []);

  useEffect(() => {
    refreshUnreadCount();
    const id = setInterval(refreshUnreadCount, 60_000);
    return () => clearInterval(id);
  }, [refreshUnreadCount]);

  // Register lightweight PWA Service Worker for offline notes & flashcards
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const setFontSizeScale = useCallback(async (scale: "normal" | "large" | "xl") => {
    setFontSizeScaleState(scale);
    await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fontSizeScale: scale }),
    }).catch(() => {});
  }, []);

  const switchCourse = useCallback(
    async (newTrack: CourseSlug, nextSem?: number): Promise<boolean> => {
      const res = await fetch("/api/course/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackSlug: newTrack,
          semester: nextSem ?? semester,
          confirmSwitch: true,
        }),
      });
      if (!res.ok) return false;
      setTrackSlug(newTrack);
      if (nextSem) setSemester(nextSem);
      router.refresh();
      return true;
    },
    [router, semester]
  );

  const openQuickTask = useCallback(
    (prefill?: {
      title?: string;
      subjectId?: number;
      topicId?: number;
      sourceType?: string;
    }) => {
      const defaultDue = new Date(Date.now() + 2 * 60 * 60 * 1000);
      const pad = (n: number) => String(n).padStart(2, "0");
      const localIso = `${defaultDue.getFullYear()}-${pad(defaultDue.getMonth() + 1)}-${pad(
        defaultDue.getDate()
      )}T${pad(defaultDue.getHours())}:${pad(defaultDue.getMinutes())}`;

      setQtTitle(prefill?.title || "");
      setQtNotes("");
      setQtPriority("medium");
      setQtRepeat("none");
      setQtRemindMins(10);
      setQtDueLocal(localIso);
      setQtSubjectId(prefill?.subjectId);
      setQtTopicId(prefill?.topicId);
      setQtSourceType(prefill?.sourceType || "manual");
      setQuickTaskOpen(true);
    },
    []
  );

  async function submitQuickTask(e: React.FormEvent) {
    e.preventDefault();
    if (!qtTitle.trim()) return;
    setQtSaving(true);
    try {
      const dueIso = qtDueLocal ? new Date(qtDueLocal).toISOString() : new Date().toISOString();
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: qtTitle.trim(),
          notes: qtNotes.trim() || undefined,
          dueAt: dueIso,
          priority: qtPriority,
          repeatRule: qtRepeat,
          remindBeforeMins: qtRemindMins,
          subjectId: qtSubjectId,
          topicId: qtTopicId,
          sourceType: qtSourceType,
        }),
      });
      if (res.ok) {
        setQuickTaskOpen(false);
        setQtSavedToast(`Added "${qtTitle.trim()}" to your ${trackSlug.toUpperCase()} tasks!`);
        setTimeout(() => setQtSavedToast(null), 3000);
        router.refresh();
      }
    } finally {
      setQtSaving(false);
    }
  }

  return (
    <CourseContext.Provider
      value={{
        trackSlug,
        semester,
        fontSizeScale,
        unreadNotifications,
        setFontSizeScale,
        switchCourse,
        openQuickTask,
        refreshUnreadCount,
      }}
    >
      {children}

      {qtSavedToast && (
        <div className="fixed top-16 right-4 z-50 rounded-2xl bg-slate-900 text-white px-4 py-2.5 text-xs font-bold shadow-lg flex items-center gap-2">
          <Bell className="h-3.5 w-3.5 text-amber-400" />
          {qtSavedToast}
        </div>
      )}

      {quickTaskOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3">
          <form
            onSubmit={submitQuickTask}
            className="w-full max-w-md rounded-[28px] bg-white dark:bg-slate-900 p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold flex items-center gap-1.5">
                <Plus className="h-4 w-4 text-[#7C6CF6]" />
                Quick Add {trackSlug.toUpperCase()} Task
              </h3>
              <button
                type="button"
                onClick={() => setQuickTaskOpen(false)}
                className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 inline-flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              required
              placeholder="e.g. Revise GST Input Tax Credit u/s 16"
              value={qtTitle}
              onChange={(e) => setQtTitle(e.target.value)}
              className="w-full h-11 rounded-2xl border border-slate-200 dark:border-slate-700 bg-transparent px-3.5 text-sm font-semibold"
            />

            <textarea
              rows={2}
              placeholder="Optional study notes..."
              value={qtNotes}
              onChange={(e) => setQtNotes(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-xs"
            />

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="font-bold text-slate-500 block mb-1">Due Date & Time</label>
                <input
                  type="datetime-local"
                  value={qtDueLocal}
                  onChange={(e) => setQtDueLocal(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 font-semibold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-500 block mb-1">Remind Me</label>
                <select
                  value={qtRemindMins}
                  onChange={(e) => setQtRemindMins(Number(e.target.value))}
                  className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 font-semibold"
                >
                  <option value={0}>At due time</option>
                  <option value={10}>10 min before</option>
                  <option value={60}>1 hour before</option>
                  <option value={1440}>1 day before</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="font-bold text-slate-500 block mb-1">Priority</label>
                <select
                  value={qtPriority}
                  onChange={(e) => setQtPriority(e.target.value as "low" | "medium" | "high")}
                  className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 font-semibold"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-500 block mb-1">Repeat</label>
                <select
                  value={qtRepeat}
                  onChange={(e) => setQtRepeat(e.target.value as "none" | "daily" | "weekly")}
                  className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 font-semibold"
                >
                  <option value="none">One-time</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={qtSaving}
              className="w-full h-11 rounded-2xl bg-[#7C6CF6] hover:bg-[#6A59E6] text-white text-sm font-extrabold"
            >
              {qtSaving ? "Saving Task..." : "Save Study Task"}
            </button>
          </form>
        </div>
      )}
    </CourseContext.Provider>
  );
}
