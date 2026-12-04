import { NextResponse } from "next/server";
import { and, asc, eq, sql } from "drizzle-orm";
import {
  db,
  worlds,
  levels,
  userLevelProgress,
  userWorldUnlocks,
  userGameWallets,
  xpEvents,
} from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { assertSameCourse } from "@/lib/course-scope";
import {
  LEVEL_ECONOMY_DEFAULTS,
  isWorldUnlocked,
} from "@/lib/games/levels-config";
import { getOrRefreshGameWallet } from "@/lib/games/wallet";
import { seedWorldsAndLevels } from "@/db/seed-levels";
import { awardXp, getUserTotalXp } from "@/lib/activity-logger";

export async function GET() {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;

    let trackWorlds = await db
      .select()
      .from(worlds)
      .where(eq(worlds.trackId, activeTrackId))
      .orderBy(asc(worlds.orderIndex), asc(worlds.id));

    if (trackWorlds.length === 0) {
      await seedWorldsAndLevels({ sampleOnly: true });
      trackWorlds = await db
        .select()
        .from(worlds)
        .where(eq(worlds.trackId, activeTrackId))
        .orderBy(asc(worlds.orderIndex), asc(worlds.id));
    }

    const walletInfo = await getOrRefreshGameWallet(user.id);
    const totalXp = await getUserTotalXp(user.id);

    const progressRows = await db
      .select({
        worldId: userLevelProgress.worldId,
        stars: sql<number>`coalesce(sum(${userLevelProgress.bestStars}), 0)::int`,
        completedCount: sql<number>`count(*)::int`,
      })
      .from(userLevelProgress)
      .where(
        and(
          eq(userLevelProgress.userId, user.id),
          eq(userLevelProgress.trackId, activeTrackId)
        )
      )
      .groupBy(userLevelProgress.worldId);

    const progressMap = new Map(progressRows.map((p) => [p.worldId, p]));

    const levelCountRows = await db
      .select({
        worldId: levels.worldId,
        totalLevels: sql<number>`count(*)::int`,
      })
      .from(levels)
      .where(eq(levels.trackId, activeTrackId))
      .groupBy(levels.worldId);
    const levelCountMap = new Map(levelCountRows.map((l) => [l.worldId, l.totalLevels]));

    const unlockRows = await db
      .select()
      .from(userWorldUnlocks)
      .where(eq(userWorldUnlocks.userId, user.id));
    const explicitSet = new Set(unlockRows.map((u) => u.worldId));

    const enrichedWorlds = trackWorlds.map((w, idx) => {
      const prevWorld = idx > 0 ? trackWorlds[idx - 1] : null;
      const prevStars = prevWorld ? progressMap.get(prevWorld.id)?.stars ?? 0 : 0;
      const unlocked = isWorldUnlocked(
        w.orderIndex,
        prevStars,
        w.unlockMinStars,
        explicitSet.has(w.id)
      );
      const prog = progressMap.get(w.id);
      const totalLevels = levelCountMap.get(w.id) ?? 20;

      return {
        ...w,
        unlocked,
        earnedStars: prog?.stars ?? 0,
        maxStars: totalLevels * 3,
        completedLevels: prog?.completedCount ?? 0,
        totalLevels,
        previousWorldTitle: prevWorld?.title ?? null,
        previousWorldStars: prevStars,
      };
    });

    const totalCourseStars = enrichedWorlds.reduce((s, w) => s + w.earnedStars, 0);

    return NextResponse.json({
      trackSlug: user.trackSlug || "bcom",
      totalXp,
      totalCourseStars,
      wallet: {
        lives: walletInfo.lives,
        maxLives: walletInfo.maxLives,
        nextLifeInSeconds: walletInfo.nextLifeInSeconds,
        coins: walletInfo.coins,
        boosters: walletInfo.boosters,
        canClaimDailyChest: walletInfo.canClaimDailyChest,
      },
      economyDefaults: LEVEL_ECONOMY_DEFAULTS,
      worlds: enrichedWorlds,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Worlds GET error:", err);
    return NextResponse.json({ error: "Failed to load game worlds" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const body = await req.json();
    const action = String(body.action || "");

    const walletInfo = await getOrRefreshGameWallet(user.id);

    if (action === "claim_daily_chest") {
      if (!walletInfo.canClaimDailyChest) {
        return NextResponse.json({ error: "Daily chest already claimed today!" }, { status: 400 });
      }
      const coinBonus = LEVEL_ECONOMY_DEFAULTS.dailyChestBaseCoins + (Math.floor(Math.random() * 4) * 10);
      const xpBonus = LEVEL_ECONOMY_DEFAULTS.dailyChestBaseXp;
      const boosterTypes = ["fiftyFifty", "extraTime", "skip", "hint"] as const;
      const freeBooster = boosterTypes[Math.floor(Math.random() * boosterTypes.length)];

      const nextBoosters = {
        ...walletInfo.boosters,
        [freeBooster]: (walletInfo.boosters[freeBooster] || 0) + 1,
      };

      await db
        .update(userGameWallets)
        .set({
          coins: walletInfo.coins + coinBonus,
          boostersJson: nextBoosters,
          lastDailyChestAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(userGameWallets.userId, user.id));

      await awardXp(user.id, "daily_chest", xpBonus, new Date().toISOString().slice(0, 10));

      return NextResponse.json({
        ok: true,
        reward: { coins: coinBonus, xp: xpBonus, booster: freeBooster },
      });
    }

    if (action === "refill_lives_coins") {
      if (walletInfo.coins < LEVEL_ECONOMY_DEFAULTS.lifeRefillCoinCost) {
        return NextResponse.json({ error: "Not enough coins (need 60 coins)" }, { status: 400 });
      }
      await db
        .update(userGameWallets)
        .set({
          lives: walletInfo.maxLives,
          livesUpdatedAt: new Date(),
          coins: walletInfo.coins - LEVEL_ECONOMY_DEFAULTS.lifeRefillCoinCost,
          updatedAt: new Date(),
        })
        .where(eq(userGameWallets.userId, user.id));
      return NextResponse.json({ ok: true, lives: walletInfo.maxLives });
    }

    if (action === "refill_lives_xp") {
      const totalXp = await getUserTotalXp(user.id);
      if (totalXp < LEVEL_ECONOMY_DEFAULTS.lifeRefillXpCost) {
        return NextResponse.json({ error: "Not enough XP (need 50 XP)" }, { status: 400 });
      }
      await db.insert(xpEvents).values({
        userId: user.id,
        source: "life_refill_spend",
        points: -LEVEL_ECONOMY_DEFAULTS.lifeRefillXpCost,
      });
      await db
        .update(userGameWallets)
        .set({
          lives: walletInfo.maxLives,
          livesUpdatedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(userGameWallets.userId, user.id));
      return NextResponse.json({ ok: true, lives: walletInfo.maxLives });
    }

    if (action === "buy_booster") {
      const key = String(body.booster || "") as keyof typeof LEVEL_ECONOMY_DEFAULTS.boosterCostsCoins;
      const cost = LEVEL_ECONOMY_DEFAULTS.boosterCostsCoins[key];
      if (!cost) return NextResponse.json({ error: "Invalid booster" }, { status: 400 });
      if (walletInfo.coins < cost) {
        return NextResponse.json({ error: `Need ${cost} coins to buy ${key}` }, { status: 400 });
      }
      const nextBoosters = {
        ...walletInfo.boosters,
        [key]: (walletInfo.boosters[key] || 0) + 1,
      };
      await db
        .update(userGameWallets)
        .set({
          coins: walletInfo.coins - cost,
          boostersJson: nextBoosters,
          updatedAt: new Date(),
        })
        .where(eq(userGameWallets.userId, user.id));
      return NextResponse.json({ ok: true, boosters: nextBoosters });
    }

    if (action === "unlock_world_xp") {
      const worldId = Number(body.worldId || 0);
      const [world] = await db
        .select()
        .from(worlds)
        .where(eq(worlds.id, worldId))
        .limit(1);
      if (!world) return NextResponse.json({ error: "World not found" }, { status: 404 });
      assertSameCourse(activeTrackId, world.trackId);

      const totalXp = await getUserTotalXp(user.id);
      if (totalXp < world.skipXpCost) {
        return NextResponse.json(
          { error: `Need ${world.skipXpCost} XP to unlock early.` },
          { status: 400 }
        );
      }

      await db.insert(xpEvents).values({
        userId: user.id,
        source: "world_unlock_spend",
        points: -world.skipXpCost,
        referenceId: String(world.id),
      });

      const [existing] = await db
        .select()
        .from(userWorldUnlocks)
        .where(and(eq(userWorldUnlocks.userId, user.id), eq(userWorldUnlocks.worldId, world.id)))
        .limit(1);
      if (!existing) {
        await db.insert(userWorldUnlocks).values({
          userId: user.id,
          worldId: world.id,
          unlockedVia: "xp_skip",
        });
      }
      return NextResponse.json({ ok: true, unlockedWorldId: world.id });
    }

    return NextResponse.json({ error: "Unsupported world action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "World action failed" }, { status: 500 });
  }
}
