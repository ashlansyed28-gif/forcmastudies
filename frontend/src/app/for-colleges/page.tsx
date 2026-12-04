"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Building2, CheckCircle2 } from "lucide-react";

export default function ForCollegesPage() {
  const [collegeName, setCollegeName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [trackFocus, setTrackFocus] = useState<"BCom" | "BSc" | "Both">("Both");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/colleges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collegeName, contactName, email, phone, trackFocus, message }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not submit enquiry");
      return;
    }
    setSent(data.message);
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 space-y-6">
      <Link href="/" className="text-sm font-semibold text-blue-600 hover:underline">
        ← Back to SkillPrep
      </Link>

      <div>
        <h1 className="text-3xl font-extrabold flex items-center gap-2.5">
          <Building2 className="h-7 w-7 text-blue-600" />
          SkillPrep for Colleges & Placement Cells
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
          Partner with SkillPrep for practical BCom (Excel, Tally, GST, Banking) and BSc (Python,
          Data Analysis, Lab Reports, MSc Entrance) campus workshops.
        </p>
      </div>

      {sent ? (
        <div className="rounded-2xl border border-green-300 bg-green-50 dark:bg-green-950/40 p-6 flex items-center gap-3 text-green-800 dark:text-green-200">
          <CheckCircle2 className="h-6 w-6 shrink-0" />
          <p className="text-sm font-semibold">{sent}</p>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
        >
          <h2 className="font-bold text-lg">Request a Campus Skill Workshop</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={collegeName}
              onChange={(e) => setCollegeName(e.target.value)}
              placeholder="College / University Name"
              className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
            <input
              type="text"
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Coordinator / Principal Name"
              className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Official Email"
              className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone Number"
              className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
          </div>

          <select
            value={trackFocus}
            onChange={(e) => setTrackFocus(e.target.value as typeof trackFocus)}
            className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
          >
            <option value="Both">Both BCom & BSc Workshops</option>
            <option value="BCom">BCom (Excel, Tally, GST & Interview Prep)</option>
            <option value="BSc">BSc (Python, Data Skills & Entrance Prep)</option>
          </select>

          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Estimated number of students, preferred dates, and topics..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-sm"
          />

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            className="h-11 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
          >
            Submit Workshop Enquiry
          </button>
        </form>
      )}
    </div>
  );
}
