import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, careerRoadmaps } from "@/db";
import { AuthError, requireAdmin } from "@/lib/auth/session";
import { adminRoadmapSchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const body = await req.json();
    const parsed = adminRoadmapSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid roadmap payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.id) {
      const [updated] = await db
        .update(careerRoadmaps)
        .set({
          trackId: d.trackId,
          title: d.title,
          summary: d.summary,
          stepsJson: d.stepsJson,
        })
        .where(eq(careerRoadmaps.id, d.id))
        .returning();
      return NextResponse.json({ roadmap: updated });
    }

    const [created] = await db
      .insert(careerRoadmaps)
      .values({
        trackId: d.trackId,
        title: d.title,
        summary: d.summary,
        stepsJson: d.stepsJson,
      })
      .returning();

    return NextResponse.json({ roadmap: created }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save roadmap" }, { status: 500 });
  }
}
