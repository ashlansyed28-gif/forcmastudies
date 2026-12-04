import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, notes } from "@/db";
import { AuthError, requireAdmin } from "@/lib/auth/session";
import { adminNoteSchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const parsed = adminNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid note payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.id) {
      const [updated] = await db
        .update(notes)
        .set({
          trackId: d.trackId,
          subjectId: d.subjectId,
          semester: d.semester,
          title: d.title,
          description: d.description,
          contentMarkdown: d.contentMarkdown,
          isPaper: d.isPaper,
          yearTag: d.yearTag || null,
        })
        .where(eq(notes.id, d.id))
        .returning();
      return NextResponse.json({ note: updated });
    }

    const [created] = await db
      .insert(notes)
      .values({
        trackId: d.trackId,
        subjectId: d.subjectId,
        semester: d.semester,
        title: d.title,
        description: d.description,
        contentMarkdown: d.contentMarkdown,
        isPaper: d.isPaper,
        yearTag: d.yearTag || null,
        createdBy: admin.id,
      })
      .returning();

    return NextResponse.json({ note: created }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save note" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await requireAdmin();
    const url = new URL(req.url);
    const id = Number(url.searchParams.get("id"));
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: "Invalid note id" }, { status: 400 });
    }
    await db.delete(notes).where(eq(notes.id, id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete note" }, { status: 500 });
  }
}
