"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Download, ExternalLink } from "lucide-react";

interface CertItem {
  id: number;
  title: string;
  verifyCode: string;
  issuedAt: string;
  trackName: string;
}

export default function CertificatesPage() {
  const [certs, setCerts] = useState<CertItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/certificates")
      .then((r) => r.json())
      .then((d) => setCerts(d.certificates || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <Award className="h-6 w-6 text-amber-500" />
          Completion Certificates (Free PDF)
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Finish any mini-course lesson to unlock a verifiable PDF certificate for LinkedIn and your
          resume.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading certificates...</p>
      ) : certs.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-500">
          No certificates yet.{" "}
          <Link href="/lessons" className="text-blue-600 font-semibold underline">
            Complete a 10-minute lesson
          </Link>{" "}
          to earn your first free PDF certificate!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {certs.map((c) => {
            const linkedInUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
              c.title
            )}&organizationName=SkillPrep&certId=${encodeURIComponent(c.verifyCode)}`;

            return (
              <div
                key={c.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-bold uppercase">{c.trackName}</span>
                  <span>{c.verifyCode}</span>
                </div>
                <h2 className="font-bold text-base">{c.title}</h2>
                <p className="text-xs text-slate-500">
                  Issued {new Date(c.issuedAt).toLocaleDateString("en-IN")}
                </p>

                <div className="flex flex-wrap gap-2 pt-2">
                  <a
                    href={`/api/certificates/${c.id}/pdf`}
                    className="h-10 px-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                  >
                    <Download className="h-4 w-4" /> Download PDF
                  </a>
                  <a
                    href={linkedInUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-10 px-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Add to LinkedIn
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
