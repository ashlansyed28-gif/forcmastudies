"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  BookOpen,
  ClipboardCheck,
  Activity,
  Bookmark,
  RotateCcw,
  Users,
  User,
  Shield,
  Sun,
  Moon,
  LogOut,
  Sparkles,
  PlayCircle,
  Calendar,
  Compass,
  Gamepad2,
  Trophy,
  Award,
  HeartHandshake,
  X,
  Home,
  Search,
  Bell,
  Target,
  CheckSquare,
  Layers,
  Timer,
  BarChart3,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useTheme } from "@/components/ui/ThemeProvider";
import {
  CourseProvider,
  useCourse,
  type CourseSlug,
} from "@/components/providers/CourseProvider";
import { formatFocusMMSS } from "@/lib/focus-timer";

export interface AppShellUser {
  nickname: string | null;
  role: "student" | "admin";
  trackSlug: CourseSlug | null;
  avatarId: string;
  semester?: number;
  fontSizeScale?: "normal" | "large" | "xl";
}

const ALL_NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/ai-coach", label: "AI Doubt Coach", icon: Sparkles, highlight: true },
  { href: "/courses", label: "Courses & Subjects", icon: Target },
  { href: "/questions", label: "Question Bank", icon: BookOpen },
  { href: "/bookmarks", label: "Saved", icon: Bookmark },
  { href: "/tests", label: "Mock Tests", icon: ClipboardCheck },
  { href: "/flashcards", label: "SM-2 Flashcards", icon: Layers },
  { href: "/lessons", label: "10-Min Lessons", icon: PlayCircle },
  { href: "/tasks", label: "Tasks & Reminders", icon: CheckSquare },
  { href: "/study-plan", label: "Study Planner", icon: Calendar },
  { href: "/focus", label: "Focus Timer", icon: Timer },
  { href: "/games", label: "Game Worlds", icon: Gamepad2 },
  { href: "/analytics", label: "Analytics & Report", icon: BarChart3 },
  { href: "/notes", label: "Notes & Formulas", icon: FileText },
  { href: "/retry", label: "Retry Mistakes", icon: RotateCcw },
  { href: "/wellbeing", label: "Wellbeing", icon: HeartHandshake },
  { href: "/career", label: "Career Roadmap", icon: Compass },
  { href: "/certificates", label: "Certificates", icon: Award },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/activity", label: "My Activity", icon: Activity },
  { href: "/friends", label: "Friends", icon: Users },
  { href: "/profile", label: "Settings & Switch", icon: User },
];

interface SearchResultsPayload {
  subjects: Array<{ id: number; name: string; semester: number }>;
  topics: Array<{ id: number; name: string; subjectId: number; subjectName: string }>;
  questions: Array<{ id: number; text: string; subjectId: number; subjectName: string }>;
  notes: Array<{ id: number; title: string; subjectName: string }>;
}

function AppShellInner({
  user,
  children,
}: {
  user: AppShellUser | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedDark, setTheme } = useTheme();
  const { trackSlug, unreadNotifications, focusTimer } = useCourse();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResultsPayload | null>(null);
  const [searching, setSearching] = useState(false);

  // Full-screen / close-dashboard state
  const [fullScreenMode, setFullScreenMode] = useState(false);
  const [sidebarClosed, setSidebarClosed] = useState(false);

  useEffect(() => {
    try {
      setFullScreenMode(localStorage.getItem("sp_fullscreen_mode") === "1");
      setSidebarClosed(localStorage.getItem("sp_sidebar_closed") === "1");
    } catch {
      // ignore storage errors
    }
  }, []);

  function toggleFullScreen(next?: boolean) {
    const target = typeof next === "boolean" ? next : !fullScreenMode;
    setFullScreenMode(target);
    try {
      localStorage.setItem("sp_fullscreen_mode", target ? "1" : "0");
    } catch {
      // ignore
    }
  }

  function toggleSidebar(next?: boolean) {
    const target = typeof next === "boolean" ? next : !sidebarClosed;
    setSidebarClosed(target);
    try {
      localStorage.setItem("sp_sidebar_closed", target ? "1" : "0");
    } catch {
      // ignore
    }
  }

  const effectiveTrack = trackSlug || user?.trackSlug || "bcom";
  const trackLabel =
    effectiveTrack === "cma" ? "CMA" : effectiveTrack === "bsc" ? "B.Sc." : "B.Com";
  const trackBadgeCls =
    effectiveTrack === "cma"
      ? "bg-[#EFEAFE] text-[#5B4CE0] border border-violet-200 dark:bg-violet-950/60 dark:text-violet-300"
      : effectiveTrack === "bsc"
        ? "bg-[#E4F3EC] text-[#15803D] border border-emerald-200 dark:bg-green-950/60 dark:text-green-300"
        : "bg-[#E7EEFF] text-[#1D4ED8] border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300";

  const accentBgCls =
    effectiveTrack === "cma"
      ? "bg-[#7C6CF6]"
      : effectiveTrack === "bsc"
        ? "bg-emerald-600"
        : "bg-blue-600";

  useEffect(() => {
    if (!searchOpen || searchQuery.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery.trim())}`);
        if (res.ok) setSearchResults(await res.json());
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchOpen, searchQuery]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div
      data-track={effectiveTrack}
      className={`min-h-[100dvh] flex flex-col overflow-x-clip bg-[#F6F6FA] dark:bg-slate-950 ${
        fullScreenMode
          ? "pb-[calc(2rem+env(safe-area-inset-bottom))]"
          : "pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-10"
      }`}
    >
      {/* Floating Restore Button when Dashboard / Chrome is closed (Full-Screen Mode) */}
      {fullScreenMode && (
        <div className="fixed top-[max(0.75rem,env(safe-area-inset-top))] right-3 z-50 flex flex-wrap justify-end items-center gap-2 max-w-[calc(100vw-1.5rem)]">
          {user && focusTimer.status !== "idle" && pathname !== "/focus" && (
            <Link
              href="/focus"
              className="min-h-[44px] px-3.5 rounded-full bg-emerald-600 text-white text-xs font-extrabold tabular-nums inline-flex items-center gap-1.5 shadow-lg"
            >
              <Timer className="h-3.5 w-3.5" />
              <span>{formatFocusMMSS(focusTimer.secondsLeft)}</span>
            </Link>
          )}
          <Link
            href="/ai-coach"
            className="min-h-[44px] px-3.5 rounded-full bg-gradient-to-r from-[#5B4CE0] to-[#7C6CF6] text-white text-xs font-extrabold inline-flex items-center gap-1 shadow-lg"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Coach</span>
          </Link>
          <button
            type="button"
            onClick={() => toggleFullScreen(false)}
            aria-label="Open Dashboard & Menu"
            className="min-h-[44px] px-3.5 rounded-full bg-[#1C1C22]/90 backdrop-blur text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg border border-white/15"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span>Open Dashboard</span>
          </button>
        </div>
      )}

      {/* Top Minimal Header (hidden in fullScreenMode) */}
      {!fullScreenMode && (
        <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] bg-[#F6F6FA]/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200/50 dark:border-slate-800/60">
          <div className="mx-auto flex min-h-14 py-1 max-w-6xl items-center justify-between gap-2 px-3 sm:px-4">
            <div className="flex items-center gap-2 min-w-0">
              {user && sidebarClosed && (
                <button
                  type="button"
                  onClick={() => toggleSidebar(false)}
                  aria-label="Open Dashboard Sidebar"
                  title="Open Dashboard Sidebar"
                  className="hidden md:inline-flex h-9 w-9 items-center justify-center rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs shrink-0"
                >
                  <PanelLeftOpen className="h-4 w-4 text-[#7C6CF6]" />
                </button>
              )}
              <Link
                href={user ? "/dashboard" : "/"}
                className="flex items-center gap-2 font-extrabold text-sm sm:text-base shrink-0"
              >
                <span className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-2xl bg-[#7C6CF6] text-white font-black shadow-sm">
                  S
                </span>
                <span className="hidden xs:inline sm:inline">SkillPrep</span>
              </Link>
              {user && (
                <span className={`rounded-full px-2 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase shrink-0 ${trackBadgeCls}`}>
                  {trackLabel}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {user && focusTimer.status !== "idle" && pathname !== "/focus" && (
                <Link
                  href="/focus"
                  title="Background Focus Timer active"
                  className={`min-h-[44px] px-3 rounded-full text-xs font-extrabold tabular-nums inline-flex items-center gap-1 shadow-xs ${
                    focusTimer.status === "running"
                      ? "bg-emerald-600 text-white animate-pulse"
                      : "bg-amber-100 text-amber-900 border border-amber-300"
                  }`}
                >
                  <Timer className="h-3.5 w-3.5 shrink-0" />
                  <span>{formatFocusMMSS(focusTimer.secondsLeft)}</span>
                </Link>
              )}

              {user && (
                <Link
                  href="/ai-coach"
                  className="min-h-[44px] px-3 rounded-full bg-gradient-to-r from-[#5B4CE0] to-[#7C6CF6] text-white text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1 shadow-sm hover:opacity-95"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>AI Coach</span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label={`Search ${trackLabel}`}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs"
              >
                <Search className="h-4 w-4" />
              </button>

              <Link
                href="/tasks?view=reminders"
                aria-label="Exam Alerts & Reminders"
                className="relative inline-flex h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-[#FF6B2C] text-white text-[9px] font-black flex items-center justify-center">
                    {unreadNotifications}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={() => toggleFullScreen(true)}
                aria-label="Close Dashboard / Full Screen"
                title="Close Dashboard (Full-Screen Focus)"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs"
              >
                <Maximize2 className="h-4 w-4 text-slate-700 dark:text-slate-200" />
              </button>

              <button
                type="button"
                onClick={() => setTheme(resolvedDark ? "light" : "dark")}
                aria-label="Toggle dark mode"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs"
              >
                {resolvedDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {user?.role === "admin" && (
                <Link
                  href="/admin"
                  className="hidden sm:inline-flex h-10 items-center gap-1.5 rounded-full bg-[#EFEAFE] text-[#5B4CE0] dark:bg-violet-950/60 dark:text-violet-200 px-3 text-xs font-bold"
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>Admin</span>
                </Link>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Main Content Container */}
      <div
        className={`mx-auto flex w-full flex-1 gap-5 px-3 sm:px-4 ${
          fullScreenMode ? "max-w-4xl pt-16 pb-6" : "max-w-6xl pt-3 pb-6"
        }`}
      >
        {user && !fullScreenMode && !sidebarClosed && (
          <aside className="hidden md:flex w-56 shrink-0 flex-col gap-1">
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-3 space-y-1 shadow-xs">
              <div className="flex items-center justify-between px-2 pb-1.5 mb-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-[11px] font-extrabold uppercase text-slate-400">
                  {trackLabel} Menu
                </span>
                <button
                  type="button"
                  onClick={() => toggleSidebar(true)}
                  title="Close Dashboard Sidebar"
                  className="h-7 px-2 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 hover:bg-slate-200"
                >
                  <PanelLeftClose className="h-3 w-3" /> Close
                </button>
              </div>

              {ALL_NAV.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const isHighlight = Boolean((item as { highlight?: boolean }).highlight);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? `${accentBgCls} text-white shadow-xs`
                        : isHighlight
                          ? "bg-gradient-to-r from-[#EFEAFE] to-[#E5F4EC] dark:from-violet-950/60 dark:to-emerald-950/40 text-[#4E3ED4] dark:text-violet-200 border border-[#7C6CF6]/35 font-extrabold"
                          : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {isHighlight && !active && (
                      <span className="rounded-full bg-[#7C6CF6] text-white px-1.5 py-0.5 text-[9px] font-black shrink-0">
                        FREE
                      </span>
                    )}
                  </Link>
                );
              })}
              <Link
                href="/for-colleges"
                className="block px-3.5 py-2 text-xs font-semibold text-slate-400 hover:text-slate-700"
              >
                For Colleges →
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 rounded-2xl px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <LogOut className="h-4 w-4" />
                Log out
              </button>
            </div>
          </aside>
        )}

        <main className="min-w-0 flex-1 w-full">{children}</main>
      </div>

      {/* Course-Scoped Global Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-start justify-center p-4 pt-12 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[88dvh] overflow-y-auto scroll-touch rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-2xl space-y-3">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                type="text"
                autoFocus
                placeholder={`Search ${trackLabel} subjects, topics, questions, notes...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 min-h-[44px] bg-transparent text-sm font-semibold outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="h-11 w-11 rounded-full bg-slate-100 dark:bg-slate-800 inline-flex items-center justify-center shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {searching && <p className="text-xs text-slate-500">Searching {trackLabel}...</p>}

            {searchResults && (
              <div className="max-h-80 overflow-y-auto space-y-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                {searchResults.subjects.map((s) => (
                  <Link
                    key={`sub-${s.id}`}
                    href={`/courses/${s.id}`}
                    onClick={() => setSearchOpen(false)}
                    className="block rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <span className="font-bold text-[#5B4CE0]">Subject:</span> {s.name}
                  </Link>
                ))}
                {searchResults.topics.map((t) => (
                  <Link
                    key={`top-${t.id}`}
                    href={`/courses/${t.subjectId}`}
                    onClick={() => setSearchOpen(false)}
                    className="block rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <span className="font-bold text-emerald-700">Topic ({t.subjectName}):</span> {t.name}
                  </Link>
                ))}
                {searchResults.questions.map((q) => (
                  <Link
                    key={`q-${q.id}`}
                    href={`/courses/${q.subjectId}`}
                    onClick={() => setSearchOpen(false)}
                    className="block rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800 line-clamp-2"
                  >
                    <span className="font-bold text-amber-700">Question ({q.subjectName}):</span> {q.text}
                  </Link>
                ))}
                {searchResults.notes.map((n) => (
                  <Link
                    key={`n-${n.id}`}
                    href="/notes"
                    onClick={() => setSearchOpen(false)}
                    className="block rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <span className="font-bold text-blue-700">Note ({n.subjectName}):</span> {n.title}
                  </Link>
                ))}
                {searchResults.subjects.length +
                  searchResults.topics.length +
                  searchResults.questions.length +
                  searchResults.notes.length ===
                  0 && <p className="text-slate-500 p-2">No matches in {trackLabel}.</p>}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile More Drawer */}
      {user && mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 md:hidden flex items-end justify-center overflow-y-auto">
          <div className="w-full max-w-md rounded-t-[28px] bg-white dark:bg-slate-900 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-h-[85dvh] overflow-y-auto scroll-touch shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-extrabold text-base">All {trackLabel} Tools</p>
                <p className="text-xs text-slate-500">
                  @{user.nickname || "student"} • Course-Scoped
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="h-11 w-11 inline-flex items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                toggleFullScreen(true);
              }}
              className="w-full min-h-[44px] rounded-2xl bg-[#1C1C22] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2"
            >
              <Maximize2 className="h-3.5 w-3.5" /> Close Dashboard (Full-Screen Mode)
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              {ALL_NAV.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                const isHighlight = Boolean((item as { highlight?: boolean }).highlight);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2 rounded-2xl p-3 text-xs font-bold ${
                      active
                        ? "bg-[#7C6CF6] text-white"
                        : isHighlight
                          ? "bg-gradient-to-r from-[#EFEAFE] to-[#E5F4EC] text-[#5B4CE0] border border-[#7C6CF6]/40"
                          : "bg-[#F6F6FA] dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-white" : "text-[#7C6CF6]"}`} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
              <Link
                href="/for-colleges"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-2xl bg-[#F6F6FA] dark:bg-slate-800 p-3 text-xs font-bold"
              >
                For Colleges
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2.5 rounded-2xl bg-red-50 dark:bg-red-950/30 p-3 text-xs font-bold text-red-600"
              >
                <LogOut className="h-4 w-4" /> Log out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Dark Pill Bottom Navigation with Highlighted AI Coach */}
      {user && !fullScreenMode && (
        <nav
          aria-label="Mobile floating navigation"
          className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 md:hidden max-w-[calc(100vw-16px)]"
        >
          <div className="flex items-center gap-1 rounded-full bg-[#1C1C22] p-1.5 shadow-xl border border-white/10">
            {[
              { href: "/dashboard", label: "Home", icon: Home },
              { href: "/courses", label: "Courses", icon: Target },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-label={tab.label}
                  className={`h-11 w-11 rounded-full flex items-center justify-center transition-all shrink-0 ${
                    active
                      ? "bg-[#7C6CF6] text-white shadow-md"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </Link>
              );
            })}

            {/* Highlighted AI Doubt Coach Pill directly in Mobile Bar */}
            <Link
              href="/ai-coach"
              aria-label="AI Doubt Coach"
              className={`h-11 px-3.5 rounded-full flex items-center gap-1 text-xs font-extrabold transition-all shrink-0 ${
                pathname === "/ai-coach"
                  ? "bg-white text-[#5B4CE0] shadow-md"
                  : "bg-gradient-to-r from-[#6D5DF6] to-[#FF6B2C] text-white shadow-md"
              }`}
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>AI</span>
            </Link>

            <Link
              href="/bookmarks"
              aria-label="Saved Questions"
              className={`h-11 w-11 rounded-full flex items-center justify-center transition-all shrink-0 ${
                pathname === "/bookmarks"
                  ? "bg-[#7C6CF6] text-white shadow-md"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Bookmark className="h-4 w-4" />
            </Link>

            <button
              type="button"
              aria-label="More & Profile"
              onClick={() => setMobileMenuOpen(true)}
              className={`h-11 w-11 rounded-full flex items-center justify-center transition-all shrink-0 ${
                mobileMenuOpen || pathname === "/profile"
                  ? "bg-[#7C6CF6] text-white"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <User className="h-4 w-4" />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: AppShellUser | null;
  children: React.ReactNode;
}) {
  return (
    <CourseProvider
      initialTrackSlug={user?.trackSlug || "bcom"}
      initialSemester={user?.semester || 1}
      initialFontSizeScale={user?.fontSizeScale || "normal"}
    >
      <AppShellInner user={user}>{children}</AppShellInner>
    </CourseProvider>
  );
}
