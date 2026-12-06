"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bookmark,
  Download,
  ExternalLink,
  FileText,
  Highlighter,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useCourse } from "@/components/providers/CourseProvider";

interface NoteRow {
  id: number;
  title: string;
  description: string;
  semester: number;
  isPaper: boolean;
  yearTag: string | null;
  subjectId: number;
  subjectName: string;
}

interface NoteDetail extends NoteRow {
  contentMarkdown: string;
}

interface PersonalNoteRow {
  id: number;
  title: string;
  contentHtml: string;
  highlightsJson: string[];
  isBookmarked: boolean;
  sourceTag: string;
  subjectName: string | null;
  updatedAt: string;
}

interface FormulaSheetRow {
  subjectId: number;
  subjectName: string;
  summary: string;
  lastResearchedAt: string | null;
  keyTopics: Array<{ name: string; importanceScore: number; sourceUrl: string | null }>;
}

function NotesInner() {
  const { trackSlug } = useCourse();
  const params = useSearchParams();
  const initialOpen = params.get("open");

  const [tab, setTab] = useState<"library" | "formulas" | "personal">("library");
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [personalNotes, setPersonalNotes] = useState<PersonalNoteRow[]>([]);
  const [formulaSheets, setFormulaSheets] = useState<FormulaSheetRow[]>([]);
  const [subjects, setSubjects] = useState<Array<{ id: number; name: string }>>([]);
  const [semester, setSemester] = useState("all");
  const [subjectId, setSubjectId] = useState("all");
  const [onlyPapers, setOnlyPapers] = useState(false);
  const [q, setQ] = useState("");
  const [activeNote, setActiveNote] = useState<NoteDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newHighlight, setNewHighlight] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    if (initialOpen) openNote(Number(initialOpen));
  }, [initialOpen]);

  async function loadAll() {
    setLoading(true);
    const cacheKey = `sp_notes_${trackSlug}`;
    const query = new URLSearchParams();
    if (semester !== "all") query.set("semester", semester);
    if (subjectId !== "all") query.set("subjectId", subjectId);
    if (onlyPapers) query.set("papers", "true");
    if (q.trim()) query.set("q", q.trim());

    try {
      const [libRes, persRes] = await Promise.all([
        fetch(`/api/notes?${query.toString()}`),
        fetch(`/api/personal-notes${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`),
      ]);
      const libData = await libRes.json();
      const persData = persRes.ok ? await persRes.json() : {};
      setNotes(libData.notes || []);
      setSubjects(libData.subjects || []);
      setPersonalNotes(persData.personalNotes || []);
      setFormulaSheets(persData.formulaSheets || []);
      localStorage.setItem(
        cacheKey,
        JSON.stringify({
          notes: libData.notes || [],
          personalNotes: persData.personalNotes || [],
          formulaSheets: persData.formulaSheets || [],
        })
      );
    } catch {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        setNotes(parsed.notes || []);
        setPersonalNotes(parsed.personalNotes || []);
        setFormulaSheets(parsed.formulaSheets || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semester, subjectId, onlyPapers, q, trackSlug]);

  async function openNote(id: number) {
    if (!Number.isFinite(id)) return;
    const res = await fetch(`/api/notes/${id}`);
    const data = await res.json();
    if (data.note) setActiveNote(data.note);
  }

  async function createPersonalNote(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    const res = await fetch("/api/personal-notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle.trim(),
        contentHtml: newContent.trim(),
        highlights: newHighlight.trim() ? [newHighlight.trim()] : [],
        subjectId: subjectId !== "all" ? Number(subjectId) : undefined,
      }),
    });
    if (res.ok) {
      setNewTitle("");
      setNewContent("");
      setNewHighlight("");
      setShowCreate(false);
      await loadAll();
    }
  }

  async function toggleBookmarkPersonal(n: PersonalNoteRow) {
    await fetch("/api/personal-notes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: n.id, isBookmarked: !n.isBookmarked }),
    });
    await loadAll();
  }

  async function deletePersonal(id: number) {
    await fetch(`/api/personal-notes?id=${id}`, { method: "DELETE" });
    await loadAll();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold">{trackSlug.toUpperCase()} Notes, Formulas & Highlights</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Researched formula sheets, rich study notes, and offline cached model papers.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setTab("personal");
            setShowCreate((s) => !s);
          }}
          className="h-10 px-4 rounded-full bg-[#7C6CF6] text-white text-xs font-extrabold inline-flex items-center gap-1"
        >
          <Plus className="h-4 w-4" /> Write Rich Note
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: "library", label: `Notes & Papers (${notes.length})` },
          { id: "formulas", label: `Formula & Revision Sheets (${formulaSheets.length})` },
          { id: "personal", label: `My Highlights & Notes (${personalNotes.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`shrink-0 h-9 px-4 rounded-full text-xs font-bold ${
              tab === t.id
                ? "bg-[#1C1C22] text-white"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search across notes, formulas & highlights..."
            className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-3 text-sm"
          />
        </div>
        <select
          value={semester}
          onChange={(e) => setSemester(e.target.value)}
          className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
        >
          <option value="all">All Semesters</option>
          {[1, 2, 3, 4, 5, 6].map((s) => (
            <option key={s} value={String(s)}>
              Semester {s}
            </option>
          ))}
        </select>
        <select
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
          className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
        >
          <option value="all">All Subjects</option>
          {subjects.map((sub) => (
            <option key={sub.id} value={String(sub.id)}>
              {sub.name}
            </option>
          ))}
        </select>
      </div>

      {tab === "library" && (
        <>
          <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={onlyPapers}
              onChange={(e) => setOnlyPapers(e.target.checked)}
              className="h-4 w-4"
            />
            Show Previous-Year / Model Papers only
          </label>

          {loading ? (
            <div className="h-40 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ) : notes.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-500">
              No notes found for these filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {notes.map((n) => (
                <div
                  key={n.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold mb-2">
                      <span className="rounded bg-blue-50 text-blue-700 px-2 py-0.5">
                        {n.subjectName}
                      </span>
                      <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5">
                        Sem {n.semester}
                      </span>
                      {n.isPaper && (
                        <span className="rounded bg-amber-100 text-amber-800 px-2 py-0.5">
                          Paper {n.yearTag || ""}
                        </span>
                      )}
                    </div>
                    <h2 className="font-bold text-base mb-1">{n.title}</h2>
                    <p className="text-xs text-slate-500">{n.description}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => openNote(n.id)}
                      className="flex-1 h-10 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <FileText className="h-3.5 w-3.5" /> Read Note
                    </button>
                    <a
                      href={`/api/resources/download?noteId=${n.id}`}
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1"
                    >
                      <Download className="h-3.5 w-3.5" /> Offline .txt
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "formulas" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {formulaSheets.map((fs) => (
            <div
              key={fs.subjectId}
              className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-extrabold text-sm flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[#7C6CF6]" /> {fs.subjectName}
                </h2>
                <span className="text-[10px] font-bold text-slate-400">
                  Quick Sheet
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {fs.summary || "Core exam definitions, formulas, and high-yield rules."}
              </p>
              <div className="space-y-1.5">
                {fs.keyTopics.map((kt, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-[#EFEAFE]/60 dark:bg-violet-950/30 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-bold">★ {kt.name}</span>
                    {kt.sourceUrl && (
                      <a
                        href={kt.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 inline-flex items-center gap-1 shrink-0"
                      >
                        Source <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "personal" && (
        <div className="space-y-4">
          {showCreate && (
            <form
              onSubmit={createPersonalNote}
              className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
            >
              <input
                type="text"
                required
                placeholder="Note title..."
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm font-bold"
              />
              <textarea
                required
                rows={4}
                placeholder="Rich study note content, worked examples, steps..."
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-xs"
              />
              <input
                type="text"
                placeholder="Optional key highlight / takeaway pill..."
                value={newHighlight}
                onChange={(e) => setNewHighlight(e.target.value)}
                className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-amber-50/40 px-3 text-xs"
              />
              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-[#7C6CF6] text-white text-xs font-extrabold"
              >
                Save to Offline Notes
              </button>
            </form>
          )}

          {personalNotes.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center text-sm text-slate-500">
              No personal notes yet. Save AI doubt answers or write your own revision notes!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {personalNotes.map((pn) => (
                <div
                  key={pn.id}
                  className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded-full bg-[#EFEAFE] text-[#5B4CE0] px-2 py-0.5 text-[10px] font-bold uppercase">
                        {pn.sourceTag.replace(/_/g, " ")}
                      </span>
                      <h3 className="font-extrabold text-sm mt-1">{pn.title}</h3>
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => toggleBookmarkPersonal(pn)}
                        className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 inline-flex items-center justify-center"
                        aria-label="Bookmark note"
                      >
                        <Bookmark
                          className={`h-4 w-4 ${
                            pn.isBookmarked ? "fill-amber-400 text-amber-500" : "text-slate-400"
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePersonal(pn.id)}
                        className="h-8 w-8 rounded-full text-slate-400 hover:text-rose-600 inline-flex items-center justify-center"
                        aria-label="Delete note"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">
                    {pn.contentHtml}
                  </p>
                  {(pn.highlightsJson || []).map((hl, i) => (
                    <div
                      key={i}
                      className="rounded-xl bg-amber-100/80 dark:bg-amber-950/50 px-3 py-1.5 text-[11px] font-bold text-amber-950 dark:text-amber-200 flex items-center gap-1.5"
                    >
                      <Highlighter className="h-3.5 w-3.5 shrink-0" />
                      {hl}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeNote && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full max-h-[88dvh] overflow-y-auto scroll-touch p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-start gap-4">
              <div>
                <p className="text-xs font-bold text-blue-600">{activeNote.subjectName}</p>
                <h2 className="text-xl font-extrabold">{activeNote.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveNote(null)}
                aria-label="Close note"
                className="h-11 w-11 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="prose dark:prose-invert max-w-none text-sm whitespace-pre-wrap leading-relaxed">
              {activeNote.contentMarkdown}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function NotesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading notes...</p>}>
      <NotesInner />
    </Suspense>
  );
}
