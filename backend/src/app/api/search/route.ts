import { NextResponse } from "next/server";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db, subjects, topics, questions, notes } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim();

    if (!q || q.length < 2) {
      return NextResponse.json({
        trackSlug: user.trackSlug || "bcom",
        subjects: [],
        topics: [],
        questions: [],
        notes: [],
      });
    }

    const pattern = `%${q}%`;

    const matchedSubjects = await db
      .select({ id: subjects.id, name: subjects.name, semester: subjects.semester })
      .from(subjects)
      .where(and(eq(subjects.trackId, activeTrackId), ilike(subjects.name, pattern)))
      .limit(8);

    const matchedTopics = await db
      .select({
        id: topics.id,
        name: topics.name,
        subjectId: topics.subjectId,
        subjectName: subjects.name,
        importanceScore: topics.importanceScore,
      })
      .from(topics)
      .innerJoin(subjects, eq(topics.subjectId, subjects.id))
      .where(and(eq(subjects.trackId, activeTrackId), ilike(topics.name, pattern)))
      .orderBy(desc(topics.importanceScore))
      .limit(10);

    const matchedQuestions = await db
      .select({
        id: questions.id,
        text: questions.text,
        subjectId: questions.subjectId,
        subjectName: subjects.name,
        difficulty: questions.difficulty,
      })
      .from(questions)
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .where(
        and(
          eq(questions.trackId, activeTrackId),
          eq(questions.isActive, true),
          or(ilike(questions.text, pattern), ilike(questions.explanation, pattern))!
        )
      )
      .limit(10);

    const matchedNotes = await db
      .select({
        id: notes.id,
        title: notes.title,
        description: notes.description,
        subjectName: subjects.name,
      })
      .from(notes)
      .innerJoin(subjects, eq(notes.subjectId, subjects.id))
      .where(
        and(
          eq(notes.trackId, activeTrackId),
          or(ilike(notes.title, pattern), ilike(notes.description, pattern))!
        )
      )
      .limit(8);

    return NextResponse.json({
      trackSlug: user.trackSlug || "bcom",
      subjects: matchedSubjects,
      topics: matchedTopics,
      questions: matchedQuestions,
      notes: matchedNotes,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
