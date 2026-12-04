"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  BellRing,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  Clock,
  Plus,
  RefreshCw,
  Trash2,
  Zap,
} from "lucide-react";
import { useCourse } from "@/components/providers/CourseProvider";

interface TaskSubtask {
  id: string;
  title: string;
  done: boolean;
}

interface StudyTaskRow {
  id: number;
  title: string;
  notes: string | null;
  dueAt: string;
  dueDayStr: string;
  priority: "low" | "medium" | "high";
  status: "todo" | "doing" | "done";
  repeatRule: "none" | "daily" | "weekly";
  subtasksJson: TaskSubtask[];
  remindBeforeMins: number;
  subjectName: string | null;
  topicName: string | null;
}

interface NotificationRow {
  id: number;
  kind: string;
  title: string;
  body: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

type TaskTab = "today" | "upcoming" | "overdue" | "completed" | "calendar" | "reminders";

export default function TasksPage() {
  const { trackSlug, openQuickTask, refreshUnreadCount } = useCourse();
  const [tab, setTab] = useState<TaskTab>("today");
  const [tasks, setTasks] = useState<StudyTaskRow[]>([]);
  const [counts, setCounts] = useState({ today: 0, upcoming: 0, overdue: 0, completed: 0 });
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [pushPerm, setPushPerm] = useState<string>("default");
  const [newSubtaskText, setNewSubtaskText] = useState<Record<number, string>>({});

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPushPerm(Notification.permission);
    }
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search).get("view");
      if (p === "reminders") setTab("reminders");
    }
  }, []);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const apiView = tab === "calendar" || tab === "reminders" ? "all" : tab;
      const [tRes, nRes] = await Promise.all([
        fetch(`/api/tasks?view=${apiView}`),
        fetch("/api/notifications"),
      ]);
      if (tRes.ok) {
        const td = await tRes.json();
        setTasks(td.tasks || []);
        if (td.counts) setCounts(td.counts);
      }
      if (nRes.ok) {
        const nd = await nRes.json();
        setNotifications(nd.notifications || []);
      }
      await refreshUnreadCount();
    } finally {
      setLoading(false);
    }
  }, [tab, refreshUnreadCount]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  async function enableBrowserPush() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setToast("Browser notifications are not supported here.");
      return;
    }
    const perm = await Notification.requestPermission();
    setPushPerm(perm);
    if (perm === "granted") {
      new Notification(`SkillPrep ${trackSlug.toUpperCase()} Reminders Active`, {
        body: "You will get study nudges and due-task alerts right on this device.",
      });
      setToast("Browser reminders enabled!");
    }
  }

  async function toggleTaskStatus(t: StudyTaskRow, nextStatus: "todo" | "doing" | "done") {
    const res = await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: t.id, status: nextStatus }),
    });
    const d = await res.json();
    if (res.ok && d.xpEarned > 0) {
      setToast(`Completed "${t.title}" (+${d.xpEarned} XP toward your streak!)`);
    }
    await loadTasks();
  }

  async function toggleSubtask(t: StudyTaskRow, subId: string) {
    const nextSubs = t.subtasksJson.map((s) =>
      s.id === subId ? { ...s, done: !s.done } : s
    );
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: t.id, subtasks: nextSubs }),
    });
    await loadTasks();
  }

  async function addSubtask(t: StudyTaskRow) {
    const txt = (newSubtaskText[t.id] || "").trim();
    if (!txt) return;
    const nextSubs = [
      ...(t.subtasksJson || []),
      { id: String(Date.now()), title: txt, done: false },
    ];
    setNewSubtaskText((prev) => ({ ...prev, [t.id]: "" }));
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: t.id, subtasks: nextSubs }),
    });
    await loadTasks();
  }

  async function rescheduleMissed() {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reschedule_missed" }),
    });
    const d = await res.json();
    setToast(`Rescheduled ${d.rescheduledCount || 0} overdue tasks cleanly forward!`);
    await loadTasks();
  }

  async function deleteTask(id: number) {
    await fetch(`/api/tasks?id=${id}`, { method: "DELETE" });
    await loadTasks();
  }

  async function markAllNotificationsRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await loadTasks();
  }

  // Calendar grid grouped by dueDayStr for next 14 days
  const calendarDays = useMemo(() => {
    const base = new Date();
    return Array.from({ length: 14 }, (_, i) => {
      const d = new Date(base.getTime() + i * 86_400_000);
      const iso = d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      return {
        iso,
        label: d.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
        }),
        items: tasks.filter((t) => t.dueDayStr === iso),
      };
    });
  }, [tasks]);

  return (
    <div className="max-w-md md:max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <CheckCircle2 className="h-6 w-6 text-[#7C6CF6]" />
            {trackSlug.toUpperCase()} Study Tasks & Reminders
          </h1>
          <p className="text-xs text-slate-500">
            Completing tasks earns XP, protects your streak, and updates your study plan (Asia/Kolkata).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {pushPerm !== "granted" && (
            <button
              type="button"
              onClick={enableBrowserPush}
              className="h-10 px-3.5 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <BellRing className="h-3.5 w-3.5" /> Enable Alerts
            </button>
          )}
          {counts.overdue > 0 && (
            <button
              type="button"
              onClick={rescheduleMissed}
              className="h-10 px-3.5 rounded-full bg-rose-100 text-rose-800 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Reschedule Overdue ({counts.overdue})
            </button>
          )}
          <button
            type="button"
            onClick={() => openQuickTask()}
            className="h-10 px-4 rounded-full bg-[#7C6CF6] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="h-4 w-4" /> New Task
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <Zap className="h-4 w-4" /> {toast}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: "today", label: `Today (${counts.today})` },
            { id: "upcoming", label: `Upcoming (${counts.upcoming})` },
            { id: "overdue", label: `Overdue (${counts.overdue})` },
            { id: "completed", label: `Completed (${counts.completed})` },
            { id: "calendar", label: "Calendar" },
            { id: "reminders", label: `Reminders (${notifications.filter((n) => !n.isRead).length})` },
          ] as Array<{ id: TaskTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`shrink-0 h-9 px-3.5 rounded-full text-xs font-bold ${
              tab === t.id
                ? "bg-[#1C1C22] text-white"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-24 rounded-3xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : tab === "calendar" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {calendarDays.map((day) => (
            <div
              key={day.iso}
              className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-2"
            >
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="flex items-center gap-1.5">
                  <CalendarIcon className="h-3.5 w-3.5 text-[#7C6CF6]" />
                  {day.label}
                </span>
                <span className="text-slate-400">{day.items.length} tasks</span>
              </div>
              {day.items.length === 0 ? (
                <p className="text-[11px] text-slate-400">Free day / light revision</p>
              ) : (
                <div className="space-y-1.5">
                  {day.items.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-xl p-2 text-xs font-semibold flex items-center justify-between ${
                        item.status === "done"
                          ? "bg-emerald-50 text-emerald-800 line-through"
                          : "bg-slate-50 dark:bg-slate-800"
                      }`}
                    >
                      <span className="truncate">{item.title}</span>
                      <span className="text-[10px] uppercase font-bold opacity-75">
                        {item.priority}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : tab === "reminders" ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold flex items-center gap-1.5">
              <Bell className="h-4 w-4 text-[#FF6B2C]" /> Notification Center & Smart Nudges
            </h2>
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="text-xs font-bold text-[#7C6CF6] hover:underline"
            >
              Mark all read
            </button>
          </div>
          {notifications.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 p-6 text-center text-sm text-slate-500">
              No notifications yet. Add tasks with due reminders to receive alerts!
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-2xl border p-4 space-y-1 ${
                  n.isRead
                    ? "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                    : "bg-[#EFEAFE]/70 dark:bg-violet-950/40 border-[#7C6CF6]"
                }`}
              >
                <div className="flex justify-between text-xs">
                  <span className="font-extrabold">{n.title}</span>
                  <span className="text-slate-400">
                    {new Date(n.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{n.body}</p>
              </div>
            ))
          )}
        </div>
      ) : tasks.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
          <p className="font-extrabold text-sm">No tasks in this view</p>
          <p className="text-xs text-slate-500">
            Tap &quot;+ New Task&quot; or add items directly from any topic, mock test, or study plan.
          </p>
          <button
            type="button"
            onClick={() => openQuickTask()}
            className="h-10 px-4 rounded-full bg-[#7C6CF6] text-white text-xs font-extrabold"
          >
            + Create First Task
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {tasks.map((t) => (
            <div
              key={t.id}
              className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    aria-label="Toggle task complete"
                    onClick={() =>
                      toggleTaskStatus(t, t.status === "done" ? "todo" : "done")
                    }
                    className={`mt-0.5 h-6 w-6 rounded-full border-2 inline-flex items-center justify-center shrink-0 ${
                      t.status === "done"
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "border-slate-300 hover:border-[#7C6CF6]"
                    }`}
                  >
                    {t.status === "done" && <Check className="h-3.5 w-3.5" />}
                  </button>
                  <div className="min-w-0">
                    <h3
                      className={`font-extrabold text-sm ${
                        t.status === "done" ? "line-through text-slate-400" : ""
                      }`}
                    >
                      {t.title}
                    </h3>
                    {t.notes && (
                      <p className="text-xs text-slate-500 mt-0.5 whitespace-pre-line">{t.notes}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] font-bold">
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Clock className="h-3 w-3" />
                        {new Date(t.dueAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 capitalize ${
                          t.priority === "high"
                            ? "bg-rose-100 text-rose-700"
                            : t.priority === "medium"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {t.priority}
                      </span>
                      {t.repeatRule !== "none" && (
                        <span className="rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-2 py-0.5 capitalize">
                          Repeats {t.repeatRule}
                        </span>
                      )}
                      {t.subjectName && (
                        <span className="rounded-full bg-blue-50 text-blue-700 px-2 py-0.5">
                          {t.subjectName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {t.status !== "done" && (
                    <select
                      value={t.status}
                      onChange={(e) =>
                        toggleTaskStatus(t, e.target.value as "todo" | "doing" | "done")
                      }
                      className="h-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-2 text-xs font-bold"
                    >
                      <option value="todo">Todo</option>
                      <option value="doing">Doing</option>
                      <option value="done">Done</option>
                    </select>
                  )}
                  <button
                    type="button"
                    aria-label="Delete task"
                    onClick={() => deleteTask(t.id)}
                    className="h-8 w-8 rounded-full text-slate-400 hover:text-rose-600 inline-flex items-center justify-center"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Subtasks Checklist */}
              <div className="pl-9 space-y-1.5">
                {(t.subtasksJson || []).map((st) => (
                  <label key={st.id} className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={st.done}
                      onChange={() => toggleSubtask(t, st.id)}
                      className="h-3.5 w-3.5"
                    />
                    <span className={st.done ? "line-through text-slate-400" : ""}>
                      {st.title}
                    </span>
                  </label>
                ))}
                {t.status !== "done" && (
                  <div className="flex gap-1.5 pt-1">
                    <input
                      type="text"
                      placeholder="+ Add subtask..."
                      value={newSubtaskText[t.id] || ""}
                      onChange={(e) =>
                        setNewSubtaskText((prev) => ({ ...prev, [t.id]: e.target.value }))
                      }
                      className="flex-1 h-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => addSubtask(t)}
                      className="h-8 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"
                    >
                      Add
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
