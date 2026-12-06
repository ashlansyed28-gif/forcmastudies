"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, Download, LogOut, Save, ShieldCheck, Trash2 } from "lucide-react";
import { AVATARS } from "@/components/ui/AvatarBadge";
import { useCourse, type CourseSlug } from "@/components/providers/CourseProvider";

interface CourseProgressSummary {
  id: number;
  slug: CourseSlug;
  name: string;
  description: string;
  isActive: boolean;
  savedProgress: {
    testsAttempted: number;
    levelStars: number;
    levelsCompleted: number;
    tasksCount: number;
    flashcardsCount: number;
  };
}

export default function ProfilePage() {
  const router = useRouter();
  const { fontSizeScale, setFontSizeScale, switchCourse } = useCourse();

  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [nickname, setNickname] = useState("");
  const [avatarId, setAvatarId] = useState("owl");
  const [trackSlug, setTrackSlug] = useState<CourseSlug>("bcom");
  const [semester, setSemester] = useState(1);
  const [examDate, setExamDate] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [dailyStudyHours, setDailyStudyHours] = useState(3);
  const [publicStreakEnabled, setPublicStreakEnabled] = useState(false);
  const [friendRequestsOptIn, setFriendRequestsOptIn] = useState(true);
  const [emailRemindersOptIn, setEmailRemindersOptIn] = useState(false);
  const [weeklyReportOptIn, setWeeklyReportOptIn] = useState(true);

  const [courseSummaries, setCourseSummaries] = useState<CourseProgressSummary[]>([]);
  const [pendingSwitchTarget, setPendingSwitchTarget] = useState<CourseProgressSummary | null>(null);
  const [switchSemester, setSwitchSemester] = useState(1);
  const [switchingCourse, setSwitchingCourse] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function loadProfileAndCourses() {
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([fetch("/api/profile"), fetch("/api/course/switch")]);
      const d = await pRes.json();
      if (d.profile) {
        setEmail(d.profile.email);
        setEmailVerified(d.profile.emailVerified);
        setNickname(d.profile.nickname || "");
        setAvatarId(d.profile.avatarId || "owl");
        setTrackSlug(d.profile.trackSlug || "bcom");
        setSemester(d.profile.semester || 1);
        setSwitchSemester(d.profile.semester || 1);
        setExamDate(d.profile.examDate || "");
        setReferralCode(d.profile.referralCode || "");
      }
      if (d.settings) {
        setTimezone(d.settings.timezone || "Asia/Kolkata");
        setPublicStreakEnabled(Boolean(d.settings.publicStreakEnabled));
        setFriendRequestsOptIn(Boolean(d.settings.friendRequestsOptIn));
        setDailyStudyHours(Number(d.settings.dailyStudyHours || 3));
        setEmailRemindersOptIn(Boolean(d.settings.emailRemindersOptIn));
        setWeeklyReportOptIn(d.settings.weeklyReportOptIn !== false);
      }
      if (cRes.ok) {
        const cd = await cRes.json();
        setCourseSummaries(cd.courses || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProfileAndCourses();
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);

    const payload: Record<string, unknown> = {
      nickname,
      avatarId,
      semester,
      examDate,
      timezone,
      dailyStudyHours,
      publicStreakEnabled,
      friendRequestsOptIn,
      emailRemindersOptIn,
      weeklyReportOptIn,
    };
    if (newPassword) {
      payload.currentPassword = currentPassword;
      payload.newPassword = newPassword;
    }

    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not update profile");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setStatusMsg("Profile, accessibility & reminder preferences saved.");
    router.refresh();
  }

  async function confirmCourseSwitch() {
    if (!pendingSwitchTarget) return;
    setSwitchingCourse(true);
    try {
      const ok = await switchCourse(pendingSwitchTarget.slug, switchSemester);
      if (ok) {
        setTrackSlug(pendingSwitchTarget.slug);
        setSemester(switchSemester);
        setStatusMsg(
          `Switched active course to ${pendingSwitchTarget.name}. Previous ${trackSlug.toUpperCase()} progress remains safely saved!`
        );
        setPendingSwitchTarget(null);
        await loadProfileAndCourses();
      } else {
        setErrorMsg("Could not switch course. Try again.");
      }
    } finally {
      setSwitchingCourse(false);
    }
  }

  async function logoutAll() {
    await fetch("/api/auth/logout-all", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function deleteAccount() {
    if (
      !confirm(
        "Permanently delete your SkillPrep account and ALL study history, tests, bookmarks, and streaks? This cannot be undone."
      )
    ) {
      return;
    }
    const res = await fetch("/api/profile", { method: "DELETE" });
    if (res.ok) {
      router.push("/");
      router.refresh();
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 max-w-2xl animate-pulse">
        <div className="h-10 w-64 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-44 rounded-3xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-64 rounded-3xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-extrabold">Settings, Course Switch & Privacy</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {email} • {emailVerified ? "Email Verified ✓" : "Email Unverified"} • Referral Code:{" "}
          <strong>{referralCode}</strong>
        </p>
      </div>

      {errorMsg && <p className="rounded-xl bg-rose-50 text-rose-700 p-3 text-sm font-bold">{errorMsg}</p>}
      {statusMsg && <p className="rounded-xl bg-emerald-50 text-emerald-700 p-3 text-sm font-bold">{statusMsg}</p>}

      {/* Confirmed Course Switcher (preserves separate progress per course) */}
      <section
        id="switch-course"
        className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-base flex items-center gap-2">
              <ArrowRightLeft className="h-4 w-4 text-[#7C6CF6]" />
              Switch Active Course
            </h2>
            <p className="text-xs text-slate-500">
              All data, worlds, notes, tests, flashcards, and tasks stay isolated per course and saved separately.
            </p>
          </div>
          <span className="rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-2.5 py-0.5 text-xs font-extrabold uppercase">
            Active: {trackSlug}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {courseSummaries.map((c) => (
            <div
              key={c.id}
              className={`rounded-2xl border-2 p-3.5 flex flex-col justify-between gap-2.5 ${
                c.isActive
                  ? "border-[#7C6CF6] bg-[#EFEAFE]/40 dark:bg-violet-950/30"
                  : "border-slate-200 dark:border-slate-800"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-sm">{c.name}</h3>
                  {c.isActive && (
                    <ShieldCheck className="h-4 w-4 text-[#5B4CE0]" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  {c.savedProgress.testsAttempted} tests • {c.savedProgress.levelStars}★ •{" "}
                  {c.savedProgress.flashcardsCount} cards • {c.savedProgress.tasksCount} tasks
                </p>
              </div>
              {c.isActive ? (
                <span className="text-[11px] font-extrabold text-[#5B4CE0]">Currently Active</span>
              ) : (
                <button
                  type="button"
                  onClick={() => setPendingSwitchTarget(c)}
                  className="h-9 rounded-xl bg-slate-900 dark:bg-white dark:text-slate-900 text-white text-xs font-extrabold"
                >
                  Switch to {c.name}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Confirmation Modal for Switching Course */}
      {pendingSwitchTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md max-h-[88dvh] overflow-y-auto scroll-touch rounded-[26px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-extrabold">
              Switch to {pendingSwitchTarget.name}?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Your existing <strong>{trackSlug.toUpperCase()}</strong> test attempts, notes, tasks,
              flashcards, and level stars remain safely stored separately. You can switch back
              anytime.
            </p>
            <div>
              <label className="text-xs font-bold block mb-1">
                {pendingSwitchTarget.slug === "cma" ? "Stage / Level" : "Semester"}
              </label>
              <select
                value={switchSemester}
                onChange={(e) => setSwitchSemester(Number(e.target.value))}
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm font-semibold"
              >
                {[1, 2, 3, 4, 5, 6].map((s) => (
                  <option key={s} value={s}>
                    {pendingSwitchTarget.slug === "cma" ? `Stage / Group ${s}` : `Semester ${s}`}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPendingSwitchTarget(null)}
                className="flex-1 h-11 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={switchingCourse}
                onClick={confirmCourseSwitch}
                className="flex-1 h-11 rounded-xl bg-[#7C6CF6] text-white text-xs font-extrabold"
              >
                {switchingCourse ? "Switching..." : `Confirm Switch`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Accessibility Font Size Controls */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="font-extrabold text-base">Accessibility & Readability</h2>
        <p className="text-xs text-slate-500">Adjust app font size for comfortable long-reading sessions.</p>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: "normal", label: "Standard" },
              { id: "large", label: "Large (17.5px)" },
              { id: "xl", label: "Extra Large" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFontSizeScale(opt.id)}
              className={`h-10 rounded-xl text-xs font-extrabold border ${
                fontSizeScale === opt.id
                  ? "bg-[#7C6CF6] text-white border-[#7C6CF6]"
                  : "border-slate-200 dark:border-slate-700"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      <form
        onSubmit={saveProfile}
        className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Nickname</label>
            <input
              type="text"
              required
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Daily Study Hours</label>
            <input
              type="number"
              min={1}
              max={16}
              value={dailyStudyHours}
              onChange={(e) => setDailyStudyHours(Number(e.target.value))}
              className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Semester / Level</label>
            <select
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              {[1, 2, 3, 4, 5, 6].map((s) => (
                <option key={s} value={s}>
                  {trackSlug === "cma" ? `Stage / Group ${s}` : `Semester ${s}`}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Primary Exam Date</label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Time Zone</label>
          <select
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
          >
            <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
            <option value="UTC">UTC</option>
            <option value="Asia/Dubai">Asia/Dubai</option>
            <option value="Europe/London">Europe/London</option>
          </select>
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-500 mb-2">Avatar</span>
          <div className="grid grid-cols-6 gap-2">
            {AVATARS.map((av) => (
              <button
                key={av.id}
                type="button"
                onClick={() => setAvatarId(av.id)}
                className={`h-11 rounded-xl border-2 text-xl flex items-center justify-center ${
                  avatarId === av.id
                    ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40"
                    : "border-slate-200 dark:border-slate-800"
                }`}
              >
                {av.emoji}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="flex items-center justify-between text-sm">
            <span>Email task reminders & daily study nudges</span>
            <input
              type="checkbox"
              checked={emailRemindersOptIn}
              onChange={(e) => setEmailRemindersOptIn(e.target.checked)}
              className="h-4 w-4"
            />
          </label>
          <label className="flex items-center justify-between text-sm">
            <span>Weekly progress report digest</span>
            <input
              type="checkbox"
              checked={weeklyReportOptIn}
              onChange={(e) => setWeeklyReportOptIn(e.target.checked)}
              className="h-4 w-4"
            />
          </label>
          <label className="flex items-center justify-between text-sm">
            <span>Public streak sharing link</span>
            <input
              type="checkbox"
              checked={publicStreakEnabled}
              onChange={(e) => setPublicStreakEnabled(e.target.checked)}
              className="h-4 w-4"
            />
          </label>
          <label className="flex items-center justify-between text-sm">
            <span>Allow friend requests by nickname</span>
            <input
              type="checkbox"
              checked={friendRequestsOptIn}
              onChange={(e) => setFriendRequestsOptIn(e.target.checked)}
              className="h-4 w-4"
            />
          </label>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <p className="text-xs font-bold uppercase text-slate-400">Change Password (Optional)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (8+ chars)"
              className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          className="h-11 px-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
        >
          <Save className="h-4 w-4" />
          Save Changes
        </button>
      </form>

      {/* Data Rights & Sessions */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="font-bold text-base">Your Data & Security</h2>
        <div className="flex flex-wrap gap-3">
          <a
            href="/api/profile/export?format=json"
            className="h-10 px-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Download My Data (JSON)
          </a>
          <button
            type="button"
            onClick={logoutAll}
            className="h-10 px-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" />
            Log out from all devices
          </button>
          <button
            type="button"
            onClick={deleteAccount}
            className="h-10 px-4 inline-flex items-center gap-2 rounded-xl border border-red-200 dark:border-red-900 text-sm font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <Trash2 className="h-4 w-4" />
            Delete Account & All Data
          </button>
        </div>
      </section>
    </div>
  );
}
