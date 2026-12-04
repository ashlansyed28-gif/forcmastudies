import { NextResponse } from "next/server";
import { and, asc, eq, ilike, or } from "drizzle-orm";
import { db, notes, subjects, tracks } from "@/db";
import { getCurrentUser } from "@/lib/auth/session";
import { resolveStrictCourse } from "@/lib/course-scope";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const url = new URL(req.url);
    const strictCourse = await resolveStrictCourse(user, url.searchParams.get("track"));
    const trackSlug = strictCourse?.trackSlug || "bcom";
    const semesterParam = url.searchParams.get("semester");
    const subjectIdParam = url.searchParams.get("subjectId");
    const q = url.searchParams.get("q")?.trim();
    const onlyPapers = url.searchParams.get("papers") === "true";

    const [track] = await db
      .select()
      .from(tracks)
      .where(eq(tracks.slug, trackSlug))
      .limit(1);

    if (!track) {
      return NextResponse.json({ notes: [], subjects: [] });
    }

    const conditions = [eq(notes.trackId, track.id)];
    if (semesterParam && semesterParam !== "all") {
      conditions.push(eq(notes.semester, Number(semesterParam)));
    }
    if (subjectIdParam && subjectIdParam !== "all") {
      conditions.push(eq(notes.subjectId, Number(subjectIdParam)));
    }
    if (onlyPapers) {
      conditions.push(eq(notes.isPaper, true));
    }
    if (q) {
      conditions.push(
        or(ilike(notes.title, `%${q}%`), ilike(notes.description, `%${q}%`))!
      );
    }

    const rows = await db
      .select({
        id: notes.id,
        title: notes.title,
        description: notes.description,
        semester: notes.semester,
        isPaper: notes.isPaper,
        yearTag: notes.yearTag,
        subjectId: notes.subjectId,
        subjectName: subjects.name,
        createdAt: notes.createdAt,
      })
      .from(notes)
      .innerJoin(subjects, eq(notes.subjectId, subjects.id))
      .where(and(...conditions))
      .orderBy(asc(notes.semester), asc(subjects.name), asc(notes.title));

    const trackSubjects = await db
      .select()
      .from(subjects)
      .where(eq(subjects.trackId, track.id))
      .orderBy(asc(subjects.semester), asc(subjects.orderIndex));

    return NextResponse.json({ notes: rows, subjects: trackSubjects });
  } catch (err) {
    console.error("Notes GET error:", err);
    return NextResponse.json({ error: "Failed to load notes" }, { status: 500 });
  }
}
