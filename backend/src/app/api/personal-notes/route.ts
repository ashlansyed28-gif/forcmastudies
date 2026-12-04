import { NextResponse } from "next/server";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { db, personalNotes, subjects, topics } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";

const createNoteSchema = z.object({
  title: z.string().trim().min(2).max(160),
  contentHtml: z.string().trim().min(2).max(15000),
  subjectId: z.coerce.number().int().positive().optional(),
  topicId: z.coerce.number().int().positive().optional(),
  highlights: z.array(z.string()).default([]),
  sourceTag: z.enum(["manual", "ai_doubt", "formula"]).default("manual"),
});

const patchNoteSchema = z.object({
  id: z.coerce.number().int().positive(),
  title: z.string().trim().min(2).max(160).optional(),
  contentHtml: z.string().trim().min(2).max(15000).optional(),
  highlights: z.array(z.string()).optional(),
  isBookmarked: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim();

    const conditions = [
      eq(personalNotes.userId, user.id),
      eq(personalNotes.trackId, activeTrackId),
    ];
    if (q) {
      conditions.push(
        or(
          ilike(personalNotes.title, `%${q}%`),
          ilike(personalNotes.contentHtml, `%${q}%`)
        )!
      );
    }

    const list = await db
      .select({
        note: personalNotes,
        subjectName: subjects.name,
        topicName: topics.name,
      })
      .from(personalNotes)
      .leftJoin(subjects, eq(personalNotes.subjectId, subjects.id))
      .leftJoin(topics, eq(personalNotes.topicId, topics.id))
      .where(and(...conditions))
      .orderBy(desc(personalNotes.updatedAt));

    // Synthesize subject formula / quick-revision sheets from researched topics in active course
    const formulaSubjects = await db
      .select({
        subjectId: subjects.id,
        subjectName: subjects.name,
        syllabusSummary: subjects.syllabusSummary,
        lastResearchedAt: subjects.lastResearchedAt,
      })
      .from(subjects)
      .where(eq(subjects.trackId, activeTrackId))
      .limit(22);

    const topicRows = await db
      .select({
        subjectId: topics.subjectId,
        name: topics.name,
        importanceScore: topics.importanceScore,
        sourceUrlsJson: topics.sourceUrlsJson,
      })
      .from(topics)
      .innerJoin(subjects, eq(topics.subjectId, subjects.id))
      .where(eq(subjects.trackId, activeTrackId))
      .orderBy(desc(topics.importanceScore));

    const topicsBySub = new Map<
      number,
      Array<{ name: string; importanceScore: number; sourceUrl: string | null }>
    >();
    for (const t of topicRows) {
      const arr = topicsBySub.get(t.subjectId) || [];
      arr.push({
        name: t.name,
        importanceScore: t.importanceScore,
        sourceUrl: Array.isArray(t.sourceUrlsJson) ? t.sourceUrlsJson[0] ?? null : null,
      });
      topicsBySub.set(t.subjectId, arr);
    }

    const formulaSheets = formulaSubjects.map((s) => ({
      subjectId: s.subjectId,
      subjectName: s.subjectName,
      summary: s.syllabusSummary || "",
      lastResearchedAt: s.lastResearchedAt,
      keyTopics: (topicsBySub.get(s.subjectId) || []).slice(0, 4),
    }));

    return NextResponse.json({
      trackSlug: user.trackSlug || "bcom",
      personalNotes: list.map((r) => ({
        ...r.note,
        subjectName: r.subjectName,
        topicName: r.topicName,
      })),
      formulaSheets,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load personal notes" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const body = await req.json();
    const parsed = createNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid note" },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(personalNotes)
      .values({
        userId: user.id,
        trackId: activeTrackId,
        subjectId: parsed.data.subjectId ?? null,
        topicId: parsed.data.topicId ?? null,
        title: parsed.data.title,
        contentHtml: parsed.data.contentHtml,
        highlightsJson: parsed.data.highlights,
        sourceTag: parsed.data.sourceTag,
      })
      .returning();

    return NextResponse.json({ ok: true, note: created });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save note" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const body = await req.json();
    const parsed = patchNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid note update" }, { status: 400 });
    }

    const updateSet: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.data.title) updateSet.title = parsed.data.title;
    if (parsed.data.contentHtml) updateSet.contentHtml = parsed.data.contentHtml;
    if (parsed.data.highlights) updateSet.highlightsJson = parsed.data.highlights;
    if (typeof parsed.data.isBookmarked === "boolean") {
      updateSet.isBookmarked = parsed.data.isBookmarked;
    }

    const [updated] = await db
      .update(personalNotes)
      .set(updateSet)
      .where(
        and(
          eq(personalNotes.id, parsed.data.id),
          eq(personalNotes.userId, user.id),
          eq(personalNotes.trackId, activeTrackId)
        )
      )
      .returning();

    return NextResponse.json({ ok: true, note: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update note" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const id = Number(url.searchParams.get("id") || 0);
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    await db
      .delete(personalNotes)
      .where(and(eq(personalNotes.id, id), eq(personalNotes.userId, user.id)));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete note" }, { status: 500 });
  }
}
