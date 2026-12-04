import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, streakShares, users, streaks, tracks, userSettings } from "@/db";
import { getEffectiveDisplayStreak } from "@/lib/streak";

export async function GET(
  _req: Request,
  context: { params: Promise<{ shareId: string }> }
) {
  const { shareId } = await context.params;
  const [record] = await db
    .select({
      user: users,
      streak: streaks,
      track: tracks,
      settings: userSettings,
    })
    .from(streakShares)
    .innerJoin(users, eq(streakShares.userId, users.id))
    .leftJoin(streaks, eq(users.id, streaks.userId))
    .leftJoin(tracks, eq(users.trackId, tracks.id))
    .leftJoin(userSettings, eq(users.id, userSettings.userId))
    .where(and(eq(streakShares.shareId, shareId), eq(streakShares.isPublic, true)))
    .limit(1);

  if (!record) {
    return NextResponse.json({ share: null }, { status: 404 });
  }

  const streakCount = record.streak
    ? getEffectiveDisplayStreak(
        {
          currentStreak: record.streak.currentStreak,
          longestStreak: record.streak.longestStreak,
          lastActiveDate: record.streak.lastActiveDate,
          freezesAvailable: record.streak.freezesAvailable,
          lastFreezeAwardedAtStreak: record.streak.lastFreezeAwardedAtStreak,
        },
        new Date(),
        record.settings?.timezone || "Asia/Kolkata"
      )
    : 0;

  return NextResponse.json({
    share: {
      nickname: record.user.nickname || "Student",
      referralCode: record.user.referralCode,
      trackSlug: record.track?.slug || "bcom",
      streakCount,
    },
  });
}
