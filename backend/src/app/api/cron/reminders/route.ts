import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { runReminderSchedulerCycle } from "@/lib/tasks/scheduler";

export async function POST(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

  const user = await getCurrentUser();
  const isCronAuthorized = Boolean(cronSecret && bearerToken && bearerToken === cronSecret);
  const isAdmin = user?.role === "admin";

  if (!isCronAuthorized && !isAdmin) {
    return NextResponse.json({ error: "Unauthorized reminder trigger" }, { status: 401 });
  }

  const summary = await runReminderSchedulerCycle();
  return NextResponse.json({ ok: true, ...summary });
}
