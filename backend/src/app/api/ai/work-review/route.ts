import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, workSubmissions } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import {
  AI_DISCLAIMER,
  buildTrackSystemPrompt,
  callClaude,
  checkAiRateLimit,
} from "@/lib/ai/claude";
import { getStudentStudyContext } from "@/lib/ai/context";
import { awardXp, logStudentActivity } from "@/lib/activity-logger";

const workSchema = z.object({
  title: z.string().trim().min(3).max(160),
  contentText: z.string().trim().min(20, "Paste at least 20 characters for meaningful feedback").max(8000),
});

export async function GET() {
  try {
    const user = await requireUser();
    const list = await db
      .select()
      .from(workSubmissions)
      .where(eq(workSubmissions.userId, user.id))
      .orderBy(desc(workSubmissions.createdAt))
      .limit(10);

    return NextResponse.json({ submissions: list, disclaimer: AI_DISCLAIMER });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load submissions" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const rate = checkAiRateLimit(user.id);
    if (!rate.allowed) {
      return NextResponse.json({ error: "AI rate limit reached. Try again later." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = workSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid work submission" },
        { status: 400 }
      );
    }

    const trackSlug = user.trackSlug || "bcom";
    const ctx = await getStudentStudyContext(user.id);
    const system =
      buildTrackSystemPrompt(trackSlug, ctx.summaryText) +
      '\n\nReview the student submission and reply strictly as valid JSON with keys: "strengths" (string[]), "mistakes" (string[]), "improvements" (string[]), "overallNote" (string).';

    const aiRes = await callClaude({
      system,
      messages: [
        {
          role: "user",
          content: `Assignment Title: ${parsed.data.title}\n\nStudent Work:\n${parsed.data.contentText}`,
        },
      ],
      maxTokens: 900,
    });

    let feedback: {
      strengths: string[];
      mistakes: string[];
      improvements: string[];
      overallNote: string;
    };

    if (!aiRes.usedFallback) {
      try {
        const jsonMatch = aiRes.text.match(/\{[\s\S]*\}/);
        feedback = JSON.parse(jsonMatch ? jsonMatch[0] : aiRes.text);
      } catch {
        feedback = {
          strengths: ["Clear attempt submitted for review."],
          mistakes: [],
          improvements: [aiRes.text],
          overallNote: "Reviewed by Claude AI.",
        };
      }
    } else {
      const hasNumbers = /\d/.test(parsed.data.contentText);
      const wordCount = parsed.data.contentText.split(/\s+/).length;
      feedback = {
        strengths: [
          `Good structure (${wordCount} words submitted on "${parsed.data.title}").`,
          hasNumbers ? "Includes numerical values/calculations." : "Clear conceptual narrative.",
        ],
        mistakes: [
          trackSlug === "bsc"
            ? "Check that every numerical value states explicit SI units and significant figures."
            : "Verify Debit/Credit narration and whether GST split (CGST+SGST vs IGST) is explicitly stated.",
        ],
        improvements: [
          "Add a concise 1-line conclusion or final answer box at the end.",
          "Double-check formulas/journal totals before university submission.",
        ],
        overallNote:
          "Structured review generated locally (add ANTHROPIC_API_KEY for full line-by-line Claude grading).",
      };
    }

    const [created] = await db
      .insert(workSubmissions)
      .values({
        userId: user.id,
        trackId: user.trackId || 1,
        title: parsed.data.title,
        contentText: parsed.data.contentText,
        aiFeedbackJson: feedback,
      })
      .returning();

    await logStudentActivity(user.id, "work_submitted", String(created.id), {
      title: parsed.data.title,
    });
    await awardXp(user.id, "work_submitted", 15, String(created.id));

    return NextResponse.json({
      submission: created,
      disclaimer: AI_DISCLAIMER,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Work review error:", err);
    return NextResponse.json({ error: "Could not review work" }, { status: 500 });
  }
}
