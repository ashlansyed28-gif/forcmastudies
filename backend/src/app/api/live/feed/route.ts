import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db, changeAlerts, questions, subjects, topics, tracks } from "@/db";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserAdaptiveTargetDifficulty } from "@/lib/live-engine/pipeline";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const url = new URL(req.url);
    const trackSlug = url.searchParams.get("track") || user?.trackSlug || "bcom";

    const [track] = await db
      .select()
      .from(tracks)
      .where(eq(tracks.slug, trackSlug))
      .limit(1);

    const alerts = await db
      .select()
      .from(changeAlerts)
      .where(and(eq(changeAlerts.trackSlug, trackSlug), eq(changeAlerts.status, "published")))
      .orderBy(desc(changeAlerts.createdAt))
      .limit(10);

    const todaysConcept = alerts.find((a) => a.alertType === "daily_concept") ?? alerts[0] ?? null;
    const examAlerts = alerts.filter((a) => a.alertType !== "daily_concept");

    const updatedQuestions = track
      ? await db
          .select({
            id: questions.id,
            text: questions.text,
            difficulty: questions.difficulty,
            topperTip: questions.topperTip,
            sourceUrl: questions.sourceUrl,
            sourceName: questions.sourceName,
            asOfDate: questions.asOfDate,
            effectiveDate: questions.effectiveDate,
            updatedAt: questions.updatedAt,
            subjectName: subjects.name,
            topicName: topics.name,
            frequencyCount: questions.frequencyCount,
          })
          .from(questions)
          .innerJoin(subjects, eq(questions.subjectId, subjects.id))
          .innerJoin(topics, eq(questions.topicId, topics.id))
          .where(
            and(
              eq(questions.trackId, track.id),
              eq(questions.isActive, true),
              eq(questions.isOutdated, false),
              eq(questions.isNewThisWeek, true)
            )
          )
          .orderBy(desc(questions.updatedAt))
          .limit(8)
      : [];

    const adaptiveDifficulty = user ? await getUserAdaptiveTargetDifficulty(user.id) : "medium";

    return NextResponse.json({
      trackSlug,
      todaysConcept,
      examAlerts,
      updatedThisWeek: updatedQuestions,
      adaptiveDifficulty,
      mockTestOfWeek: {
        title: `${trackSlug.toUpperCase()} Mock Test of the Week`,
        questionCount: 10,
        durationMinutes: 12,
      },
    });
  } catch (err) {
    console.error("Live feed error:", err);
    return NextResponse.json({ error: "Failed to load live feed" }, { status: 500 });
  }
}
