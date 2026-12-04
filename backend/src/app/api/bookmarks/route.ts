import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, bookmarks, questions, subjects, topics } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { logStudentActivity } from "@/lib/activity-logger";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const subjectId = url.searchParams.get("subjectId");
    const difficulty = url.searchParams.get("difficulty");

    const conditions = [
      eq(bookmarks.userId, user.id),
      ...(user.trackId ? [eq(questions.trackId, user.trackId)] : []),
    ];
    if (subjectId && subjectId !== "all") {
      conditions.push(eq(questions.subjectId, Number(subjectId)));
    }
    if (difficulty && difficulty !== "all") {
      conditions.push(eq(questions.difficulty, difficulty));
    }

    const saved = await db
      .select({
        bookmarkId: bookmarks.id,
        savedAt: bookmarks.createdAt,
        id: questions.id,
        text: questions.text,
        options: questions.optionsJson,
        correctIndex: questions.correctIndex,
        explanation: questions.explanation,
        difficulty: questions.difficulty,
        yearTag: questions.yearTag,
        subjectId: questions.subjectId,
        subjectName: subjects.name,
        topicName: topics.name,
      })
      .from(bookmarks)
      .innerJoin(questions, eq(bookmarks.questionId, questions.id))
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .innerJoin(topics, eq(questions.topicId, topics.id))
      .where(and(...conditions))
      .orderBy(desc(bookmarks.createdAt));

    return NextResponse.json({ bookmarks: saved });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load bookmarks" }, { status: 500 });
  }
}

const toggleSchema = z.object({
  questionId: z.coerce.number().int().positive(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid questionId" }, { status: 400 });
    }

    const existing = await db
      .select()
      .from(bookmarks)
      .where(
        and(eq(bookmarks.userId, user.id), eq(bookmarks.questionId, parsed.data.questionId))
      )
      .limit(1);

    if (existing.length > 0) {
      await db.delete(bookmarks).where(eq(bookmarks.id, existing[0].id));
      await logStudentActivity(user.id, "bookmark_removed", String(parsed.data.questionId));
      return NextResponse.json({ bookmarked: false });
    }

    await db.insert(bookmarks).values({
      userId: user.id,
      questionId: parsed.data.questionId,
    });
    await logStudentActivity(user.id, "bookmark_added", String(parsed.data.questionId));
    return NextResponse.json({ bookmarked: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update bookmark" }, { status: 500 });
  }
}
