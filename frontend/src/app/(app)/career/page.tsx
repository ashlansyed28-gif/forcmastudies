"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Compass, Download, ArrowRight } from "lucide-react";

interface Roadmap {
  id: number;
  title: string;
  summary: string;
  stepsJson: Array<{
    step: number;
    title: string;
    description: string;
    skills: string[];
    roles: string[];
    nextAction: string;
  }>;
}

export default function CareerRoadmapPage() {
  const [trackSlug, setTrackSlug] = useState<"bcom" | "bsc" | "cma">("bcom");
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);

  useEffect(() => {
    fetch(`/api/career?track=${trackSlug}`)
      .then((r) => r.json())
      .then((d) => setRoadmaps(d.roadmaps || []));
  }, [trackSlug]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Compass className="h-6 w-6 text-blue-600" />
            What Can I Do After This Degree?
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Clear semester-by-semester career roadmaps, entrance exams, and job-ready skills.
          </p>
        </div>

        <div className="flex rounded-xl border border-slate-200 dark:border-slate-700 p-1 bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTrackSlug("bcom")}
            className={`px-3.5 h-9 rounded-lg text-xs font-bold ${
              trackSlug === "bcom" ? "bg-blue-600 text-white" : ""
            }`}
          >
            BCom Paths
          </button>
          <button
            type="button"
            onClick={() => setTrackSlug("bsc")}
            className={`px-3.5 h-9 rounded-lg text-xs font-bold ${
              trackSlug === "bsc" ? "bg-green-600 text-white" : ""
            }`}
          >
            BSc Paths
          </button>
          <button
            type="button"
            onClick={() => setTrackSlug("cma")}
            className={`px-3.5 h-9 rounded-lg text-xs font-bold ${
              trackSlug === "cma" ? "bg-[#7C6CF6] text-white" : ""
            }`}
          >
            CMA (ICMAI)
          </button>
        </div>
      </div>

      {roadmaps.map((rm) => (
        <section key={rm.id} className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="text-xl font-bold mb-1">{rm.title}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">{rm.summary}</p>
          </div>

          <div className="space-y-3">
            {rm.stepsJson.map((s) => (
              <div
                key={s.step}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
              >
                <span className="text-xs font-extrabold uppercase text-blue-600">
                  Step {s.step}
                </span>
                <h3 className="text-lg font-bold mt-0.5 mb-1">{s.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">{s.description}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mb-3">
                  <div>
                    <p className="font-bold text-slate-500 uppercase mb-1">Core Skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {s.skills.map((sk) => (
                        <span
                          key={sk}
                          className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-semibold"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="font-bold text-slate-500 uppercase mb-1">Target Roles / Exams</p>
                    <div className="flex flex-wrap gap-1.5">
                      {s.roles.map((r) => (
                        <span
                          key={r}
                          className="rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 px-2.5 py-1 font-semibold"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-bold">
                  <span>Next Action: {s.nextAction}</span>
                  <Link href="/lessons" className="inline-flex items-center gap-1 text-blue-600">
                    Open Lessons <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      {/* Practical Career Templates */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="font-bold text-base mb-3">Free Templates & Datasets</h2>
        <div className="flex flex-wrap gap-2.5">
          <a
            href="/api/resources/download?slug=bcom-excel-practice"
            className="h-10 px-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            <Download className="h-4 w-4" /> BCom Excel + GST Practice (.csv)
          </a>
          <a
            href="/api/resources/download?slug=bcom-resume-checklist"
            className="h-10 px-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            <Download className="h-4 w-4" /> BCom Resume & Interview Guide (.md)
          </a>
          <a
            href="/api/resources/download?slug=bsc-python-lab-data"
            className="h-10 px-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            <Download className="h-4 w-4" /> BSc Python Lab Dataset (.csv)
          </a>
          <a
            href="/api/resources/download?slug=bsc-lab-report-template"
            className="h-10 px-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            <Download className="h-4 w-4" /> BSc Lab Practical Template (.md)
          </a>
        </div>
      </section>
    </div>
  );
}
