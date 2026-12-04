import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, careerRoadmaps, tracks } from "@/db";
import { getCurrentUser } from "@/lib/auth/session";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  const url = new URL(req.url);
  const trackSlug = url.searchParams.get("track") || user?.trackSlug || "bcom";

  const [track] = await db
    .select()
    .from(tracks)
    .where(eq(tracks.slug, trackSlug))
    .limit(1);

  if (!track) {
    return NextResponse.json({ roadmaps: [] });
  }

  const roadmaps = await db
    .select()
    .from(careerRoadmaps)
    .where(eq(careerRoadmaps.trackId, track.id));

  return NextResponse.json({ trackSlug, roadmaps });
}
