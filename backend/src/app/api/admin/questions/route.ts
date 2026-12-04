import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, questions } from "@/db";
import { AuthError, requireAdmin } from "@/lib/auth/session";
import { adminQuestionSchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const body = await req.json();
    const parsed = adminQuestionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid question payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.id) {
      const [updated] = await db
        .update(questions)
        .set({
          trackId: d.trackId,
          subjectId: d.subjectId,
          topicId: d.topicId,
          text: d.text,
          optionsJson: d.options,
          correctIndex: d.correctIndex,
          explanation: d.explanation,
          difficulty: d.difficulty,
          yearTag: d.yearTag,
          frequencyCount: d.frequencyCount,
          sourceType: d.sourceType,
        })
        .where(eq(questions.id, d.id))
        .returning();
      return NextResponse.json({ question: updated });
    }

    const [created] = await db
      .insert(questions)
      .values({
        trackId: d.trackId,
        subjectId: d.subjectId,
        topicId: d.topicId,
        text: d.text,
        optionsJson: d.options,
        correctIndex: d.correctIndex,
        explanation: d.explanation,
        difficulty: d.difficulty,
        yearTag: d.yearTag,
        frequencyCount: d.frequencyCount,
        sourceType: d.sourceType,
      })
      .returning();

    return NextResponse.json({ question: created }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save question" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await requireAdmin();
    const url = new URL(req.url);
    const id = Number(url.searchParams.get("id"));
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: "Invalid question id" }, { status: 400 });
    }
    await db.delete(questions).where(eq(questions.id, id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete question" }, { status: 500 });
  }
}
