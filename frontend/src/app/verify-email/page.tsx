"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, AlertCircle } from "lucide-react";

function VerifyEmailInner() {
  const params = useSearchParams();
  const token = params.get("token");
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState("Verifying your email...");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Verification token is missing.");
      return;
    }

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setStatus("error");
          setMessage(data.error || "Invalid or expired link.");
        } else {
          setStatus("ok");
          setMessage("Your email has been verified!");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Network error verifying email.");
      });
  }, [token]);

  return (
    <div className="min-h-[100dvh] flex items-center justify-center px-4 py-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center">
        {status === "ok" && <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto mb-3" />}
        {status === "error" && <AlertCircle className="h-12 w-12 text-red-600 mx-auto mb-3" />}
        <h1 className="text-xl font-bold mb-2">Email Verification</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">{message}</p>
        <Link
          href="/dashboard"
          className="inline-flex h-11 items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white"
        >
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Verifying...</div>}>
      <VerifyEmailInner />
    </Suspense>
  );
}
