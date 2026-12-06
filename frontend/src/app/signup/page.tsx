"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Smartphone } from "lucide-react";

function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const preferredTrack = params.get("track") === "bsc" ? "bsc" : "bcom";
  const refCode = params.get("ref") || "";
  const fromGuest = params.get("from") === "guest";
  const phoneOtpEnabled = process.env.NEXT_PUBLIC_ENABLE_PHONE_OTP === "true";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState(refCode);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [dpdpConsent, setDpdpConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devVerifyUrl, setDevVerifyUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          ageConfirmed,
          dpdpConsent,
          referralCode: referralCode || undefined,
          preferredTrack,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create account");
        return;
      }
      if (data.devVerifyUrl) {
        setDevVerifyUrl(data.devVerifyUrl);
        setTimeout(() => {
          router.push(`/onboarding?track=${preferredTrack}`);
          router.refresh();
        }, 1200);
        return;
      }
      router.push(`/onboarding?track=${preferredTrack}`);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] flex items-start sm:items-center justify-center px-4 py-8 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 mb-4"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to home
        </Link>

        <h1 className="text-2xl font-extrabold mb-1">Create your SkillPrep account</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">
          {fromGuest
            ? "Sign up now to save your mock test result and start your study streak!"
            : "Start daily BCom / BSc mock tests and track your study streak."}
        </p>

        {/* Google Login */}
        <a
          href="/api/auth/google"
          className="w-full h-11 mb-3 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Continue with Google
        </a>

        {/* Phone OTP structure (feature-flagged) */}
        {phoneOtpEnabled ? (
          <Link
            href="/login?mode=otp"
            className="w-full h-11 mb-4 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Smartphone className="h-4 w-4" />
            Sign up with Phone + OTP
          </Link>
        ) : (
          <p className="text-[11px] text-center text-slate-400 mb-4">
            Phone OTP signup is currently disabled (feature flag off).
          </p>
        )}

        <div className="relative my-4 text-center text-xs text-slate-400">
          <span className="bg-white dark:bg-slate-900 px-2 relative z-10">or with email</span>
          <div className="absolute inset-x-0 top-1/2 border-t border-slate-200 dark:border-slate-800" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="email" className="block text-sm font-medium mb-1">
              Email address
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu.in"
              className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium mb-1">
              Password (8+ characters)
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ref" className="block text-sm font-medium mb-1">
              Friend Referral Code (optional)
            </label>
            <input
              id="ref"
              type="text"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value)}
              placeholder="e.g. AB12CD34"
              className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 text-sm uppercase"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 pt-1">
            <input
              type="checkbox"
              checked={ageConfirmed}
              onChange={(e) => setAgeConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded"
            />
            <span>
              I confirm I am <strong>18+ years old</strong>, or I have parental/guardian consent to
              use SkillPrep.
            </span>
          </label>

          <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={dpdpConsent}
              onChange={(e) => setDpdpConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded"
            />
            <span>
              I accept the{" "}
              <Link href="/privacy" className="underline font-semibold" target="_blank">
                Privacy Policy
              </Link>{" "}
              (DPDP Act: we collect only study data you choose and never sell it).
            </span>
          </label>

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300">
              {error}
            </p>
          )}

          {devVerifyUrl && (
            <p className="rounded-xl bg-green-50 dark:bg-green-950/40 p-3 text-xs text-green-800 dark:text-green-200">
              Account created! Dev verification link:{" "}
              <Link href={devVerifyUrl} className="underline font-semibold">
                Verify Email
              </Link>
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm disabled:opacity-60"
          >
            {loading ? "Creating account..." : "Create Free Account"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-400">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-blue-600 hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading...</div>}>
      <SignupForm />
    </Suspense>
  );
}
