import { NextResponse } from "next/server";
import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { db, users, userSettings, xpEvents, tracks, userLevelProgress } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await requireUser();
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const activeTrackId = user.trackId || 1;

    const [mySetting] = await db
      .select({ optIn: userSettings.leaderboardOptIn })
      .from(userSettings)
      .where(eq(userSettings.userId, user.id))
      .limit(1);

    // Strictly course-scoped weekly XP leaderboard
    const rows = await db
      .select({
        userId: users.id,
        nickname: users.nickname,
        avatarId: users.avatarId,
        trackSlug: tracks.slug,
        weeklyXp: sql<number>`coalesce(sum(${xpEvents.points}), 0)::int`,
      })
      .from(users)
      .innerJoin(userSettings, eq(users.id, userSettings.userId))
      .leftJoin(tracks, eq(users.trackId, tracks.id))
      .leftJoin(
        xpEvents,
        and(eq(users.id, xpEvents.userId), gte(xpEvents.createdAt, sevenDaysAgo))
      )
      .where(
        and(
          eq(userSettings.leaderboardOptIn, true),
          eq(users.trackId, activeTrackId),
          isNull(users.deletedAt)
        )
      )
      .groupBy(users.id, users.nickname, users.avatarId, tracks.slug)
      .orderBy(desc(sql`coalesce(sum(${xpEvents.points}), 0)`))
      .limit(25);

    const starRows = await db
      .select({
        userId: userLevelProgress.userId,
        totalStars: sql<number>`coalesce(sum(${userLevelProgress.bestStars}), 0)::int`,
      })
      .from(userLevelProgress)
      .where(eq(userLevelProgress.trackId, activeTrackId))
      .groupBy(userLevelProgress.userId);
    const starMap = new Map(starRows.map((s) => [s.userId, s.totalStars]));

    return NextResponse.json({
      optedIn: Boolean(mySetting?.optIn),
      trackSlug: user.trackSlug || "bcom",
      entries: rows.map((r, idx) => ({
        rank: idx + 1,
        isMe: r.userId === user.id,
        nickname: r.nickname || "Scholar",
        avatarId: r.avatarId || "owl",
        trackSlug: r.trackSlug || user.trackSlug || "bcom",
        weeklyXp: r.weeklyXp,
        totalStars: starMap.get(r.userId) ?? 0,
      })),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load leaderboard" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const { optIn } = (await req.json()) as { optIn: boolean };
    await db
      .update(userSettings)
      .set({ leaderboardOptIn: Boolean(optIn), updatedAt: new Date() })
      .where(eq(userSettings.userId, user.id));
    return NextResponse.json({ optedIn: Boolean(optIn) });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update leaderboard setting" }, { status: 500 });
  }
}
