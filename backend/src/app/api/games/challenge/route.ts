import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, levelChallenges, levels, users, worlds } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { assertSameCourse } from "@/lib/course-scope";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const token = url.searchParams.get("token")?.trim();
    if (!token) return NextResponse.json({ error: "Missing challenge token" }, { status: 400 });

    const [row] = await db
      .select({
        challenge: levelChallenges,
        challengerNickname: users.nickname,
        levelTitle: levels.title,
        levelNumber: levels.levelNumber,
        worldTitle: worlds.title,
        worldId: worlds.id,
      })
      .from(levelChallenges)
      .innerJoin(users, eq(levelChallenges.challengerId, users.id))
      .innerJoin(levels, eq(levelChallenges.levelId, levels.id))
      .innerJoin(worlds, eq(levels.worldId, worlds.id))
      .where(eq(levelChallenges.token, token))
      .limit(1);

    if (!row) return NextResponse.json({ error: "Challenge not found" }, { status: 404 });
    assertSameCourse(user.trackId, row.challenge.trackId);

    return NextResponse.json({
      token: row.challenge.token,
      challengerNickname: row.challengerNickname || "Friend",
      challengerScore: row.challenge.challengerScore,
      challengerStars: row.challenge.challengerStars,
      levelId: row.challenge.levelId,
      levelTitle: row.levelTitle,
      levelNumber: row.levelNumber,
      worldTitle: row.worldTitle,
      worldId: row.worldId,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load challenge" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const body = await req.json();
    const levelId = Number(body.levelId || 0);
    const score = Number(body.score || 0);
    const stars = Math.max(0, Math.min(3, Number(body.stars || 0)));

    const [lvl] = await db.select().from(levels).where(eq(levels.id, levelId)).limit(1);
    if (!lvl) return NextResponse.json({ error: "Level not found" }, { status: 404 });
    assertSameCourse(activeTrackId, lvl.trackId);

    const token = crypto.randomBytes(8).toString("hex");
    await db.insert(levelChallenges).values({
      token,
      challengerId: user.id,
      trackId: activeTrackId,
      levelId,
      challengerScore: score,
      challengerStars: stars,
    });

    const shareUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/games?challenge=${token}`;
    return NextResponse.json({ ok: true, token, shareUrl });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create challenge" }, { status: 500 });
  }
}
