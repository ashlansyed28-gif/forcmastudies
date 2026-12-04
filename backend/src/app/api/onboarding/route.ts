import { NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { db, tracks, users, userSettings, subjects } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { onboardingSchema } from "@/lib/validators";
import { isValidTimeZone } from "@/lib/streak";

export async function GET() {
  const allTracks = await db.select().from(tracks);
  const allSubjects = await db.select().from(subjects);
  return NextResponse.json({ tracks: allTracks, subjects: allSubjects });
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid onboarding fields" },
        { status: 400 }
      );
    }

    const nickname = parsed.data.nickname.trim();
    const taken = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.nickname, nickname), ne(users.id, user.id)))
      .limit(1);

    if (taken.length > 0) {
      return NextResponse.json(
        { error: "That nickname is already taken. Please pick another one." },
        { status: 409 }
      );
    }

    const [track] = await db
      .select()
      .from(tracks)
      .where(eq(tracks.slug, parsed.data.trackSlug))
      .limit(1);

    if (!track) {
      return NextResponse.json({ error: "Track not found" }, { status: 404 });
    }

    await db
      .update(users)
      .set({
        trackId: track.id,
        semester: parsed.data.semester,
        subjectsJson: parsed.data.subjectIds,
        examDate: parsed.data.examDate || null,
        nickname,
        avatarId: parsed.data.avatarId,
        onboardingCompleted: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    const tz = isValidTimeZone(parsed.data.timezone) ? parsed.data.timezone : "Asia/Kolkata";
    await db
      .update(userSettings)
      .set({ timezone: tz, updatedAt: new Date() })
      .where(eq(userSettings.userId, user.id));

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Onboarding error:", err);
    return NextResponse.json({ error: "Could not save onboarding" }, { status: 500 });
  }
}
