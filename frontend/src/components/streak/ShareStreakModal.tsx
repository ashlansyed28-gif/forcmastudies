"use client";

import React, { useEffect, useState } from "react";
import { Share2, Download, Copy, Check, RefreshCw, X, Globe, Lock } from "lucide-react";

interface StreakShareData {
  shareId: string;
  isPublic: boolean;
}

export function ShareStreakModal({
  open,
  onClose,
  streakCount,
  referralCode,
  initialShare,
}: {
  open: boolean;
  onClose: () => void;
  streakCount: number;
  referralCode: string;
  initialShare: StreakShareData | null;
}) {
  const [share, setShare] = useState<StreakShareData | null>(initialShare);
  const [size, setSize] = useState<"wa" | "ig">("wa");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setShare(initialShare);
  }, [initialShare]);

  useEffect(() => {
    if (open && !share) {
      // Ensure a share record exists (private by default until student toggles it on)
      updateShare({ isPublic: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  async function updateShare(payload: { isPublic?: boolean; regenerate?: boolean }) {
    setLoading(true);
    try {
      const res = await fetch("/api/streak/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.share) setShare(data.share);
    } finally {
      setLoading(false);
    }
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const publicUrl = share
    ? `${origin}/streak/${share.shareId}?ref=${encodeURIComponent(referralCode)}`
    : "";
  const imageUrl = share ? `/api/streak/card/${share.shareId}?size=${size}` : "";

  async function handleCopy() {
    if (!publicUrl) return;
    await navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleWebShare() {
    if (!publicUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `My ${streakCount}-day SkillPrep study streak!`,
          text: `I'm on a ${streakCount}-day study streak on SkillPrep. Start yours:`,
          url: publicUrl,
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      handleCopy();
    }
  }

  const whatsappUrl = publicUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `🔥 I'm on a ${streakCount}-day study streak on SkillPrep! Start yours here: ${publicUrl}`
      )}`
    : "#";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xl max-h-[90dvh] overflow-y-auto scroll-touch">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">Share Your Study Streak</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="h-11 w-11 inline-flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Privacy toggle */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 mb-4 bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {share?.isPublic ? (
                <Globe className="h-4 w-4 text-green-600" />
              ) : (
                <Lock className="h-4 w-4 text-slate-500" />
              )}
              <div>
                <p className="text-sm font-semibold">
                  Public Streak Link: {share?.isPublic ? "ON" : "OFF"}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Shows only nickname, avatar, track & streak—never email or scores.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => updateShare({ isPublic: !share?.isPublic })}
              className={`min-h-9 px-3 rounded-lg text-xs font-semibold transition-colors ${
                share?.isPublic
                  ? "bg-green-600 text-white"
                  : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              }`}
            >
              {share?.isPublic ? "Enabled" : "Turn On"}
            </button>
          </div>
        </div>

        {/* Format picker + Card preview */}
        {share?.isPublic ? (
          <>
            <div className="flex gap-2 mb-3">
              <button
                type="button"
                onClick={() => setSize("wa")}
                className={`flex-1 h-10 rounded-lg text-xs font-semibold border ${
                  size === "wa"
                    ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                    : "border-slate-200 dark:border-slate-700"
                }`}
              >
                WhatsApp (1080×1080)
              </button>
              <button
                type="button"
                onClick={() => setSize("ig")}
                className={`flex-1 h-10 rounded-lg text-xs font-semibold border ${
                  size === "ig"
                    ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                    : "border-slate-200 dark:border-slate-700"
                }`}
              >
                Instagram Story (1080×1350)
              </button>
            </div>

            <div className="mb-4 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl}
                alt="Shareable SkillPrep streak card"
                className="w-full h-auto object-contain max-h-72 mx-auto"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 mb-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-semibold"
              >
                WhatsApp
              </a>
              <a
                href={imageUrl}
                download={`skillprep-streak-${size}.png`}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
              >
                <Download className="h-4 w-4" />
                Save Image
              </a>
              <button
                type="button"
                onClick={handleWebShare}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Share2 className="h-4 w-4" />
                Share Sheet
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied!" : "Copy Link"}
              </button>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => updateShare({ regenerate: true })}
              className="w-full inline-flex h-10 items-center justify-center gap-2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate private link ID
            </button>
          </>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-400 text-center py-4">
            Public sharing is currently <strong>OFF</strong>. Turn it on above to generate your
            WhatsApp & Instagram streak card and referral link.
          </p>
        )}
      </div>
    </div>
  );
}
