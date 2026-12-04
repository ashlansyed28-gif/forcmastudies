import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, lessons } from "@/db";
import { AuthError, requireAdmin } from "@/lib/auth/session";
import { adminLessonSchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const body = await req.json();
    const parsed = adminLessonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid lesson payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.id) {
      const [updated] = await db
        .update(lessons)
        .set({
          trackId: d.trackId,
          subjectId: d.subjectId,
          topicId: d.topicId,
          title: d.title,
          summary: d.summary,
          durationMins: d.durationMins,
          cardsJson: d.cards,
        })
        .where(eq(lessons.id, d.id))
        .returning();
      return NextResponse.json({ lesson: updated });
    }

    const [created] = await db
      .insert(lessons)
      .values({
        trackId: d.trackId,
        subjectId: d.subjectId,
        topicId: d.topicId,
        title: d.title,
        summary: d.summary,
        durationMins: d.durationMins,
        cardsJson: d.cards,
      })
      .returning();

    return NextResponse.json({ lesson: created }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save lesson" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await requireAdmin();
    const url = new URL(req.url);
    const id = Number(url.searchParams.get("id"));
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: "Invalid lesson id" }, { status: 400 });
    }
    await db.delete(lessons).where(eq(lessons.id, id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete lesson" }, { status: 500 });
  }
}
