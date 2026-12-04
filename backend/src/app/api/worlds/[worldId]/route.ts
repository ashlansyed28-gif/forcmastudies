import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db, worlds, levels, topics, userLevelProgress } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { assertSameCourse } from "@/lib/course-scope";
import { isLevelSequentiallyUnlocked } from "@/lib/games/levels-config";
import { getOrRefreshGameWallet } from "@/lib/games/wallet";

export async function GET(
  _req: Request,
  context: { params: Promise<{ worldId: string }> }
) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const { worldId: rawId } = await context.params;
    const worldId = Number(rawId);
    if (!Number.isFinite(worldId)) {
      return NextResponse.json({ error: "Invalid worldId" }, { status: 400 });
    }

    const [world] = await db
      .select()
      .from(worlds)
      .where(eq(worlds.id, worldId))
      .limit(1);

    if (!world) {
      return NextResponse.json({ error: "World not found" }, { status: 404 });
    }
    assertSameCourse(activeTrackId, world.trackId);

    const levelRows = await db
      .select({
        level: levels,
        topicName: topics.name,
      })
      .from(levels)
      .leftJoin(topics, eq(levels.topicId, topics.id))
      .where(eq(levels.worldId, world.id))
      .orderBy(asc(levels.levelNumber));

    const progRows = await db
      .select()
      .from(userLevelProgress)
      .where(
        and(
          eq(userLevelProgress.userId, user.id),
          eq(userLevelProgress.worldId, world.id)
        )
      );

    const progMap = new Map(progRows.map((p) => [p.levelId, p]));
    const completedNums = new Set<number>();
    for (const r of levelRows) {
      const p = progMap.get(r.level.id);
      if (p && p.bestStars >= 1) {
        completedNums.add(r.level.levelNumber);
      }
    }

    let currentAssigned = false;
    const enrichedLevels = levelRows.map((r) => {
      const p = progMap.get(r.level.id);
      const stars = p?.bestStars ?? 0;
      const unlocked = isLevelSequentiallyUnlocked(r.level.levelNumber, completedNums);
      let state: "locked" | "current" | "completed" = "locked";
      if (stars >= 1) {
        state = "completed";
      } else if (unlocked && !currentAssigned) {
        state = "current";
        currentAssigned = true;
      } else if (unlocked) {
        state = "current";
      }

      return {
        ...r.level,
        topicName: r.topicName || world.title,
        state,
        unlocked,
        bestStars: stars,
        bestScore: p?.bestScore ?? 0,
        bestAccuracy: p?.bestAccuracy ?? 0,
        attempts: p?.attempts ?? 0,
      };
    });

    const walletInfo = await getOrRefreshGameWallet(user.id);

    return NextResponse.json({
      world,
      trackSlug: user.trackSlug || "bcom",
      wallet: {
        lives: walletInfo.lives,
        maxLives: walletInfo.maxLives,
        nextLifeInSeconds: walletInfo.nextLifeInSeconds,
        coins: walletInfo.coins,
        boosters: walletInfo.boosters,
      },
      levels: enrichedLevels,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("World detail error:", err);
    return NextResponse.json({ error: "Failed to load level map" }, { status: 500 });
  }
}
