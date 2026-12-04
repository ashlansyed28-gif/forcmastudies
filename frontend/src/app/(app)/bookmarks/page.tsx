"use client";

import React, { useEffect, useState } from "react";
import { Star } from "lucide-react";

interface BookmarkItem {
  bookmarkId: number;
  id: number;
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: string;
  yearTag: string;
  subjectId: number;
  subjectName: string;
  topicName: string;
}

export default function BookmarksPage() {
  const [items, setItems] = useState<BookmarkItem[]>([]);
  const [difficulty, setDifficulty] = useState("all");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (difficulty !== "all") params.set("difficulty", difficulty);
    const res = await fetch(`/api/bookmarks?${params.toString()}`);
    const data = await res.json();
    setItems(data.bookmarks || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [difficulty]);

  async function removeBookmark(questionId: number) {
    await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId }),
    });
    setItems((prev) => prev.filter((i) => i.id !== questionId));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Saved Questions</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Starred questions from the Question Bank and Mock Tests.
          </p>
        </div>
        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
        >
          <option value="all">All Difficulties</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading saved questions...</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-500">
          No saved questions yet. Tap the star icon on any question to bookmark it!
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((q) => (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 font-semibold">
                    {q.subjectName}
                  </span>
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5">
                    {q.topicName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeBookmark(q.id)}
                  aria-label="Remove bookmark"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                </button>
              </div>
              <p className="font-semibold mb-2">{q.text}</p>
              <p className="text-sm text-green-700 dark:text-green-400 font-semibold">
                Answer: {String.fromCharCode(65 + q.correctIndex)}. {q.options[q.correctIndex]}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{q.explanation}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
