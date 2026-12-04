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
  Plus,
} from "lucide-react";
import { useTheme } from "@/components/ui/ThemeProvider";
import {
  CourseProvider,
  useCourse,
  type CourseSlug,
} from "@/components/providers/CourseProvider";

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
  { href: "/courses", label: "Courses & Subjects", icon: Target },
  { href: "/tasks", label: "Tasks & Reminders", icon: CheckSquare },
  { href: "/study-plan", label: "Study Planner", icon: Calendar },
  { href: "/flashcards", label: "SM-2 Flashcards", icon: Layers },
  { href: "/focus", label: "Focus Timer", icon: Timer },
  { href: "/tests", label: "Mock Tests", icon: ClipboardCheck },
  { href: "/questions", label: "Question Bank", icon: BookOpen },
  { href: "/games", label: "Game Worlds", icon: Gamepad2 },
  { href: "/analytics", label: "Analytics & Report", icon: BarChart3 },
  { href: "/lessons", label: "10-Min Lessons", icon: PlayCircle },
  { href: "/ai-coach", label: "AI Doubt & Coach", icon: Sparkles },
  { href: "/notes", label: "Notes & Formulas", icon: FileText },
  { href: "/retry", label: "Retry Mistakes", icon: RotateCcw },
  { href: "/career", label: "Career Roadmap", icon: Compass },
  { href: "/certificates", label: "Certificates", icon: Award },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/wellbeing", label: "Wellbeing", icon: HeartHandshake },
  { href: "/bookmarks", label: "Saved", icon: Bookmark },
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
  const { trackSlug, unreadNotifications, openQuickTask } = useCourse();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResultsPayload | null>(null);
  const [searching, setSearching] = useState(false);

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
      className="min-h-screen flex flex-col bg-[#F6F6FA] dark:bg-slate-950 pb-28 md:pb-10"
    >
      {/* Top Minimal Header */}
      <header className="sticky top-0 z-30 bg-[#F6F6FA]/90 dark:bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <Link
              href={user ? "/dashboard" : "/"}
              className="flex items-center gap-2 font-extrabold text-base"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#7C6CF6] text-white font-black shadow-sm">
                S
              </span>
              <span>SkillPrep</span>
            </Link>
            {user && (
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${trackBadgeCls}`}>
                {trackLabel}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={`Search ${trackLabel}`}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs"
            >
              <Search className="h-4 w-4" />
            </button>

            <Link
              href="/dashboard#alerts"
              aria-label="Exam Alerts"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs"
            >
              <Bell className="h-4 w-4" />
            </Link>

            <button
              type="button"
              onClick={() => setTheme(resolvedDark ? "light" : "dark")}
              aria-label="Toggle dark mode"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs"
            >
              {resolvedDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {user?.role === "admin" && (
              <Link
                href="/admin"
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#EFEAFE] text-[#5B4CE0] dark:bg-violet-950/60 dark:text-violet-200 px-3 text-xs font-bold"
              >
                <Shield className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-6 px-4 pt-3 pb-6">
        {user && (
          <aside className="hidden md:flex w-56 shrink-0 flex-col gap-1">
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-3 space-y-0.5 shadow-xs">
              {ALL_NAV.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-2xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? `${accentBgCls} text-white shadow-xs`
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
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

        <main className="min-w-0 flex-1 mx-auto w-full max-w-xl md:max-w-none">{children}</main>
      </div>

      {/* Course-Scoped Global Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-start justify-center p-4 pt-16">
          <div className="w-full max-w-lg rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-2xl space-y-3">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                type="text"
                autoFocus
                placeholder={`Search ${trackLabel} subjects, topics, questions, notes...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 bg-transparent text-sm font-semibold outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 inline-flex items-center justify-center"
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
        <div className="fixed inset-0 z-50 bg-black/50 md:hidden flex items-end justify-center">
          <div className="w-full max-w-md rounded-t-[28px] bg-white dark:bg-slate-900 p-5 max-h-[82vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-4">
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
                className="h-10 w-10 inline-flex items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {ALL_NAV.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 rounded-2xl p-3 text-xs font-bold ${
                      active
                        ? "bg-[#EFEAFE] text-[#5B4CE0]"
                        : "bg-[#F6F6FA] dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                    }`}
                  >
                    <Icon className="h-4 w-4 text-[#7C6CF6] shrink-0" />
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

      {/* Floating Dark Pill Bottom Navigation (Restored Template) */}
      {user && (
        <nav
          aria-label="Mobile floating navigation"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 md:hidden"
        >
          <div className="flex items-center gap-2 rounded-full bg-[#1C1C22] p-2 shadow-xl border border-white/10">
            {[
              { href: "/dashboard", label: "Home", icon: Home },
              { href: "/courses", label: "Courses", icon: Target },
              { href: "/study-plan", label: "Schedule", icon: Calendar },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-label={tab.label}
                  className={`h-11 w-11 rounded-full flex items-center justify-center transition-all ${
                    active
                      ? "bg-[#7C6CF6] text-white shadow-md scale-105"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </Link>
              );
            })}
            <button
              type="button"
              aria-label="More & Profile"
              onClick={() => setMobileMenuOpen(true)}
              className={`h-11 w-11 rounded-full flex items-center justify-center transition-all ${
                mobileMenuOpen || pathname === "/profile"
                  ? "bg-[#7C6CF6] text-white"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <User className="h-5 w-5" />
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
