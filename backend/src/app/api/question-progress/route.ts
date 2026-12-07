import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, readGuestToken } from "@/lib/auth/session";
import { resolveStrictCourse } from "@/lib/course-scope";
import { CMA_SYLLABUS_2022 } from "@/lib/cma-syllabus-2022";
import { type AttemptMode } from "@/lib/no-repeat-engine";
import {
  recordQuestionOutcomes,
  resetUserQuestionProgress,
  type PersistedAttemptMode,
} from "@/lib/question-history";
import { buildServerSession, resolveHistoryMode } from "@/lib/session-builder";

function normalizeMode(raw: string | null | undefined): AttemptMode {
  if (raw === "bank" || raw === "game" || raw === "chapter" || raw === "revise_mistakes") {
    return raw;
  }
  return "mock";
}

function normalizePersistedMode(raw: string | null | undefined): PersistedAttemptMode {
  if (raw === "bank" || raw === "game" || raw === "chapter") return raw;
  return "mock";
}

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const guestToken = user ? null : await readGuestToken();
    const url = new URL(req.url);
    const strictCourse = await resolveStrictCourse(user, url.searchParams.get("track"));
    const trackSlug = strictCourse?.trackSlug || "cma";
    const mode = normalizeMode(url.searchParams.get("mode"));
    const historyModeParam = url.searchParams.get("historyMode");
    const historyMode = historyModeParam
      ? normalizePersistedMode(historyModeParam)
      : resolveHistoryMode(mode);

    const rawRequested = Number(url.searchParams.get("requestedCount") || 20);
    const safeRequested = Number.isFinite(rawRequested) ? Math.max(1, Math.min(200, Math.floor(rawRequested))) : 20;
    const isTestMode = mode === "mock" || mode === "chapter" || mode === "revise_mistakes";
    const effectiveRequestedCount = !user && isTestMode ? Math.min(safeRequested, 5) : safeRequested;

    const { session } = await buildServerSession({
      mode,
      historyMode,
      filters: {
        trackSlug,
        stage: url.searchParams.get("stage"),
        paperCode: url.searchParams.get("paperCode"),
        chapter: url.searchParams.get("chapter"),
        subjectId: url.searchParams.get("subjectId")
          ? Number(url.searchParams.get("subjectId"))
          : null,
        topicId: url.searchParams.get("topicId")
          ? Number(url.searchParams.get("topicId"))
          : null,
        difficulty: url.searchParams.get("difficulty"),
      },
      requestedCount: effectiveRequestedCount,
      userId: user?.id ?? null,
      guestToken,
      seed: "preview",
    });

    const isGuestLimited = Boolean(!user && isTestMode && safeRequested > 5);
    const shortfallReason =
      isGuestLimited && !session.shortfallReason
        ? `Guest preview is limited to ${session.actualCount} questions. Sign up free for full ${safeRequested}-question tests.`
        : session.shortfallReason;

    return NextResponse.json({
      trackSlug,
      mode,
      historyMode,
      totalUniquePool: session.totalUniquePool,
      newCount: session.newCountInPool,
      revisionCount: session.revisionCountInPool,
      masteredCount: session.masteredCountInPool,
      sessionPreview: {
        requestedCount: effectiveRequestedCount,
        rawRequestedCount: safeRequested,
        actualCount: session.actualCount,
        newCountInSession: session.newCountInSession,
        revisionCountInSession: session.revisionCountInSession,
        fallbackCountInSession: session.fallbackCountInSession,
        shortfallReason,
        summaryLabel: session.summaryLabel,
        invalidSkippedCount: session.invalidSkippedCount,
        cycleResetTriggered: session.cycleResetTriggered,
        isGuestLimited,
      },
      syllabus: trackSlug === "cma" ? CMA_SYLLABUS_2022 : [],
    });
  } catch (err) {
    console.error("Question progress GET error:", err);
    return NextResponse.json({ error: "Failed to load question progress" }, { status: 500 });
  }
}

const recordSchema = z.object({
  mode: z.enum(["mock", "bank", "game", "chapter"]).default("bank"),
  outcomes: z
    .array(
      z.object({
        questionId: z.coerce.number().int().positive(),
        isCorrect: z.boolean(),
      })
    )
    .min(1)
    .max(200),
});

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    const guestToken = user ? null : await readGuestToken();
    const body = await req.json();
    const parsed = recordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid progress payload" }, { status: 400 });
    }

    await recordQuestionOutcomes({
      userId: user?.id ?? null,
      guestToken,
      mode: parsed.data.mode,
      outcomes: parsed.data.outcomes,
    });

    return NextResponse.json({ ok: true, recorded: parsed.data.outcomes.length });
  } catch (err) {
    console.error("Question progress POST error:", err);
    return NextResponse.json({ error: "Failed to save progress" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getCurrentUser();
    const guestToken = user ? null : await readGuestToken();
    const url = new URL(req.url);
    const modeParam = url.searchParams.get("mode");
    const mode = modeParam && modeParam !== "all" ? normalizePersistedMode(modeParam) : undefined;

    const resetCount = await resetUserQuestionProgress({
      userId: user?.id ?? null,
      guestToken,
      mode,
    });

    return NextResponse.json({ ok: true, resetCount });
  } catch (err) {
    console.error("Question progress DELETE error:", err);
    return NextResponse.json({ error: "Failed to reset progress" }, { status: 500 });
  }
}
