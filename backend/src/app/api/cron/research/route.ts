import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { runScheduledResearchBatch } from "@/lib/research/scheduler";

/**
 * Scheduled research endpoint for weekly (high-change subjects) & monthly (all others) cron runs.
 * Authorized via `Authorization: Bearer <CRON_SECRET>` or an active Admin session.
 */
export async function POST(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

  const user = await getCurrentUser();
  const isCronAuthorized = Boolean(cronSecret && bearerToken && bearerToken === cronSecret);
  const isAdmin = user?.role === "admin";

  if (!isCronAuthorized && !isAdmin) {
    return NextResponse.json({ error: "Unauthorized cron trigger" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const mode = body.mode === "monthly" ? "monthly" : "weekly";
  const limit = Math.min(25, Math.max(1, Number(body.limit || 8)));

  const batch = await runScheduledResearchBatch({ mode, limit });
  return NextResponse.json({ ok: true, ...batch });
}
