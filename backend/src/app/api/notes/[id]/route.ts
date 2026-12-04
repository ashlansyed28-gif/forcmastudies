import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, notes, subjects } from "@/db";
import { getCurrentUser } from "@/lib/auth/session";
import { logStudentActivity } from "@/lib/activity-logger";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const noteId = Number(id);
    if (!Number.isFinite(noteId)) {
      return NextResponse.json({ error: "Invalid note ID" }, { status: 400 });
    }

    const [note] = await db
      .select({
        id: notes.id,
        title: notes.title,
        description: notes.description,
        contentMarkdown: notes.contentMarkdown,
        semester: notes.semester,
        isPaper: notes.isPaper,
        yearTag: notes.yearTag,
        subjectName: subjects.name,
      })
      .from(notes)
      .innerJoin(subjects, eq(notes.subjectId, subjects.id))
      .where(eq(notes.id, noteId))
      .limit(1);

    if (!note) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    const url = new URL(req.url);
    const download = url.searchParams.get("download") === "true";

    const user = await getCurrentUser();
    if (user) {
      await logStudentActivity(
        user.id,
        download ? "note_downloaded" : "note_opened",
        String(note.id),
        { title: note.title }
      );
    }

    if (download) {
      const safeName = note.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const content = `# ${note.title}\nSubject: ${note.subjectName} | Semester ${note.semester}\n\n${note.contentMarkdown}\n`;
      return new NextResponse(content, {
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="${safeName}.md"`,
        },
      });
    }

    return NextResponse.json({ note });
  } catch (err) {
    console.error("Note detail error:", err);
    return NextResponse.json({ error: "Failed to load note" }, { status: 500 });
  }
}
