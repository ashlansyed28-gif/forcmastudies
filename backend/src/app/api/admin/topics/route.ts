import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, topics } from "@/db";
import { AuthError, requireAdmin } from "@/lib/auth/session";
import { adminTopicSchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const body = await req.json();
    const parsed = adminTopicSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid topic data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const slug =
      d.slug ||
      d.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

    if (d.id) {
      const [updated] = await db
        .update(topics)
        .set({
          subjectId: d.subjectId,
          name: d.name,
          slug,
          orderIndex: d.orderIndex,
        })
        .where(eq(topics.id, d.id))
        .returning();
      return NextResponse.json({ topic: updated });
    }

    const [created] = await db
      .insert(topics)
      .values({
        subjectId: d.subjectId,
        name: d.name,
        slug,
        orderIndex: d.orderIndex,
      })
      .returning();

    return NextResponse.json({ topic: created }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save topic" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await requireAdmin();
    const url = new URL(req.url);
    const id = Number(url.searchParams.get("id"));
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: "Invalid topic id" }, { status: 400 });
    }
    await db.delete(topics).where(eq(topics.id, id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete topic" }, { status: 500 });
  }
}
