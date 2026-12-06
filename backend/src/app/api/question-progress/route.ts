import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, readGuestToken } from "@/lib/auth/session";
import { resolveStrictCourse } from "@/lib/course-scope";
import { CMA_SYLLABUS_2022 } from "@/lib/cma-syllabus-2022";
import {
  computePoolProgressCounts,
  deduplicateQuestionItems,
} from "@/lib/no-repeat-engine";
import {
  loadUserQuestionHistory,
  recordQuestionOutcomes,
  resetUserQuestionProgress,
  type PersistedAttemptMode,
} from "@/lib/question-history";
import { queryFilteredQuestionPool } from "@/lib/question-pool-query";

function normalizeMode(raw: string | null | undefined): PersistedAttemptMode {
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

    const { rows } = await queryFilteredQuestionPool({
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
    });

    const uniquePool = deduplicateQuestionItems(rows);
    const historyMap = await loadUserQuestionHistory({
      userId: user?.id ?? null,
      guestToken,
      mode,
      questionIds: uniquePool.map((q) => q.id),
    });

    const counts = computePoolProgressCounts(uniquePool, historyMap);

    return NextResponse.json({
      trackSlug,
      mode,
      ...counts,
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
    const mode = modeParam && modeParam !== "all" ? normalizeMode(modeParam) : undefined;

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
