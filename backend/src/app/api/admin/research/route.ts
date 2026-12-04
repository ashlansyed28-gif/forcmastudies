import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth/session";
import { researchAndRefreshSubject } from "@/lib/research/agent";
import { runScheduledResearchBatch } from "@/lib/research/scheduler";
import { getSearchProviderStatus } from "@/lib/research/web-search";
import { getActiveFreeAiProvider } from "@/lib/ai/claude";

export async function GET() {
  try {
    await requireAdmin();
    const aiProvider = getActiveFreeAiProvider();
    return NextResponse.json({
      search: getSearchProviderStatus(),
      llmConfigured: aiProvider !== "fallback",
      llmProvider: aiProvider,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to check research status" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const body = await req.json();

    if (body.subjectId) {
      const result = await researchAndRefreshSubject(Number(body.subjectId));
      return NextResponse.json({ ok: true, mode: "subject", result });
    }

    if (body.trackSlug) {
      const batch = await runScheduledResearchBatch({
        mode: "course",
        trackSlug: body.trackSlug,
        limit: Number(body.limit) || 5,
      });
      return NextResponse.json({ ok: true, ...batch });
    }

    return NextResponse.json(
      { error: "Provide subjectId or trackSlug to refresh" },
      { status: 400 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Admin research POST error:", err);
    return NextResponse.json({ error: "Research refresh failed" }, { status: 500 });
  }
}
