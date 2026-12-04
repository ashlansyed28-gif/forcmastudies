import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireUser } from "@/lib/auth/session";
import { handleStudentQuestionReport } from "@/lib/live-engine/pipeline";

const reportSchema = z.object({
  questionId: z.coerce.number().int().positive(),
  reason: z.enum(["wrong_answer", "outdated_rule", "typo", "unclear"]),
  details: z.string().max(500).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = reportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid report payload" }, { status: 400 });
    }

    const result = await handleStudentQuestionReport({
      questionId: parsed.data.questionId,
      userId: user.id,
      reason: parsed.data.reason,
      details: parsed.data.details,
    });

    return NextResponse.json({
      ok: true,
      ...result,
      message: result.hiddenForReview
        ? "Thank you! This question reached 3 reports and was immediately hidden for admin review."
        : "Report submitted. Our Topper Mentor team will review it.",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Report question error:", err);
    return NextResponse.json({ error: "Could not submit report" }, { status: 500 });
  }
}
