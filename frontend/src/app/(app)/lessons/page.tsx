"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PlayCircle, CheckCircle2, Clock, Download } from "lucide-react";

interface LessonSummary {
  id: number;
  title: string;
  summary: string;
  durationMins: number;
  cardCount: number;
  subjectName: string;
  topicName: string;
  currentCard: number;
  completed: boolean;
}

export default function LessonsPage() {
  const [trackSlug, setTrackSlug] = useState<"bcom" | "bsc" | "cma">("bcom");
  const [lessons, setLessons] = useState<LessonSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/lessons")
      .then((r) => r.json())
      .then((d) => {
        setTrackSlug(d.trackSlug || "bcom");
        setLessons(d.lessons || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const downloads =
    trackSlug === "bsc"
      ? [
          { slug: "bsc-python-lab-data", label: "Python Pendulum Dataset (.csv)" },
          { slug: "bsc-lab-report-template", label: "University Lab Report Template (.md)" },
        ]
      : [
          { slug: "bcom-excel-practice", label: "Excel + GST Practice Sheet (.csv)" },
          { slug: "bcom-resume-checklist", label: "Accounting & Banking Resume Guide (.md)" },
        ];

  return (
    <div className="max-w-md md:max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">
          {trackSlug.toUpperCase()} 10-Min Lessons & Exam Tricks
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Bite-sized mobile cards with memory hooks, shortcut tricks, worked examples, and quick
          checks.
        </p>
      </div>

      {/* Track Practice Downloads */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase text-slate-400">Downloadable Skill Packs</p>
          <p className="text-sm font-semibold">
            {trackSlug === "bsc"
              ? "BSc Data Analysis & Practical Templates"
              : "BCom Excel Practice & Resume Templates"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {downloads.map((d) => (
            <a
              key={d.slug}
              href={`/api/resources/download?slug=${d.slug}`}
              className="h-10 px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              {d.label}
            </a>
          ))}
        </div>
      </section>

      {loading ? (
        <p className="text-sm text-slate-500">Loading lessons...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {lessons.map((l) => (
            <Link
              key={l.id}
              href={`/lessons/${l.id}`}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-blue-400 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs mb-2">
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 font-semibold">
                    {l.subjectName}
                  </span>
                  {l.completed ? (
                    <span className="inline-flex items-center gap-1 text-green-600 font-bold">
                      <CheckCircle2 className="h-4 w-4" /> Completed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Clock className="h-3.5 w-3.5" /> {l.durationMins} min
                    </span>
                  )}
                </div>
                <h2 className="font-bold text-base mb-1">{l.title}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">{l.summary}</p>
              </div>

              <div className="mt-4 flex items-center justify-between text-xs font-bold text-blue-600">
                <span>{l.cardCount} Reel Cards</span>
                <span className="inline-flex items-center gap-1">
                  <PlayCircle className="h-4 w-4" />
                  {l.completed ? "Review" : l.currentCard > 0 ? "Resume" : "Start Lesson"}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
