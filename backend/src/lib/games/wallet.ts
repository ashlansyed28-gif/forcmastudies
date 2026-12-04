import { eq } from "drizzle-orm";
import { db, userGameWallets } from "@/db";
import {
  LEVEL_ECONOMY_DEFAULTS,
  computeRegeneratedLives,
} from "./levels-config";

export async function getOrRefreshGameWallet(userId: number) {
  let [wallet] = await db
    .select()
    .from(userGameWallets)
    .where(eq(userGameWallets.userId, userId))
    .limit(1);

  if (!wallet) {
    const [created] = await db
      .insert(userGameWallets)
      .values({
        userId,
        lives: LEVEL_ECONOMY_DEFAULTS.maxLives,
        maxLives: LEVEL_ECONOMY_DEFAULTS.maxLives,
        coins: 120,
        boostersJson: { fiftyFifty: 2, extraTime: 2, skip: 2, hint: 2 },
      })
      .returning();
    wallet = created;
  }

  const now = new Date();
  const regen = computeRegeneratedLives(
    wallet.lives,
    wallet.maxLives,
    wallet.livesUpdatedAt,
    now
  );

  if (regen.lives !== wallet.lives) {
    const [updated] = await db
      .update(userGameWallets)
      .set({
        lives: regen.lives,
        livesUpdatedAt: regen.newLivesUpdatedAt,
        updatedAt: now,
      })
      .where(eq(userGameWallets.userId, userId))
      .returning();
    wallet = updated;
  }

  const canClaimDailyChest =
    !wallet.lastDailyChestAt ||
    wallet.lastDailyChestAt.toDateString() !== now.toDateString();

  return {
    wallet,
    lives: regen.lives,
    maxLives: wallet.maxLives,
    nextLifeInSeconds: regen.nextLifeInSeconds,
    coins: wallet.coins,
    boosters: wallet.boostersJson,
    canClaimDailyChest,
  };
}
