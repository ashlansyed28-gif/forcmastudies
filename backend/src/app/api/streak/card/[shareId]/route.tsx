import { ImageResponse } from "next/og";
import { and, eq, gte } from "drizzle-orm";
import {
  db,
  streakShares,
  users,
  streaks,
  tracks,
  userSettings,
  activityLog,
} from "@/db";
import { getDateStringInTimeZone, getEffectiveDisplayStreak } from "@/lib/streak";

export const runtime = "nodejs";

const AVATAR_EMOJI: Record<string, string> = {
  owl: "🦉",
  fox: "🦊",
  lion: "🦁",
  panda: "🐼",
  eagle: "🦅",
  lotus: "🪷",
};

export async function GET(
  req: Request,
  context: { params: Promise<{ shareId: string }> }
) {
  const { shareId } = await context.params;
  const url = new URL(req.url);
  const sizeParam = url.searchParams.get("size");
  const format = sizeParam === "story" ? "story" : sizeParam === "ig" ? "ig" : "wa";
  const width = 1080;
  const height = format === "story" ? 1920 : format === "ig" ? 1350 : 1080;

  const [record] = await db
    .select({
      share: streakShares,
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
    return new Response("Streak card not available", { status: 404 });
  }

  const tz = record.settings?.timezone || "Asia/Kolkata";
  const now = new Date();
  const streakCount = record.streak
    ? getEffectiveDisplayStreak(
        {
          currentStreak: record.streak.currentStreak,
          longestStreak: record.streak.longestStreak,
          lastActiveDate: record.streak.lastActiveDate,
          freezesAvailable: record.streak.freezesAvailable,
          lastFreezeAwardedAtStreak: record.streak.lastFreezeAwardedAtStreak,
        },
        now,
        tz
      )
    : 0;

  const trackSlug = record.track?.slug === "bsc" ? "bsc" : "bcom";
  const trackLabel = trackSlug === "bsc" ? "BSc Track" : "BCom Track";
  const primary = trackSlug === "bsc" ? "#16a34a" : "#2563eb";
  const bgGradient =
    trackSlug === "bsc"
      ? "linear-gradient(135deg, #052e16 0%, #064e3b 50%, #0f172a 100%)"
      : "linear-gradient(135deg, #0f172a 0%, #1e3a8a 50%, #172554 100%)";

  const thirtyDaysAgo = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
  const logs = await db
    .select({ createdAt: activityLog.createdAt })
    .from(activityLog)
    .where(and(eq(activityLog.userId, record.user.id), gte(activityLog.createdAt, thirtyDaysAgo)));

  const activeSet = new Set(logs.map((l) => getDateStringInTimeZone(l.createdAt, tz)));
  const last30Days: { dateStr: string; active: boolean }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const dateStr = getDateStringInTimeZone(d, tz);
    last30Days.push({ dateStr, active: activeSet.has(dateStr) });
  }

  const nickname = record.user.nickname || "SkillPrep Scholar";
  const avatar = AVATAR_EMOJI[record.user.avatarId || "owl"] || "🦉";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background: bgGradient,
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top brand bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "64px",
                height: "64px",
                borderRadius: "18px",
                background: primary,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "34px",
                fontWeight: 800,
              }}
            >
              S
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "34px", fontWeight: 800, letterSpacing: "-0.02em" }}>
                SkillPrep
              </span>
              <span style={{ fontSize: "20px", color: "#cbd5e1" }}>
                Focused Daily Learning
              </span>
            </div>
          </div>

          <div
            style={{
              padding: "12px 26px",
              borderRadius: "999px",
              background: "rgba(255,255,255,0.14)",
              border: "2px solid rgba(255,255,255,0.25)",
              fontSize: "24px",
              fontWeight: 700,
            }}
          >
            {trackLabel}
          </div>
        </div>

        {/* Center hero */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(255,255,255,0.08)",
            border: "2px solid rgba(255,255,255,0.16)",
            borderRadius: "36px",
            padding: format === "ig" ? "64px 48px" : "44px 40px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "18px",
              marginBottom: "24px",
            }}
          >
            <div
              style={{
                width: "84px",
                height: "84px",
                borderRadius: "999px",
                background: "rgba(255,255,255,0.15)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "48px",
              }}
            >
              {avatar}
            </div>
            <span style={{ fontSize: "36px", fontWeight: 700 }}>@{nickname}</span>
          </div>

          <div
            style={{
              fontSize: format === "ig" ? "156px" : "132px",
              fontWeight: 900,
              lineHeight: 1,
              color: "#fb923c",
              display: "flex",
              alignItems: "center",
              gap: "16px",
            }}
          >
            <span>🔥</span>
            <span>{streakCount}</span>
          </div>
          <div
            style={{
              fontSize: "34px",
              fontWeight: 700,
              marginTop: "12px",
              color: "#f8fafc",
            }}
          >
            DAY STUDY STREAK
          </div>

          {/* 30-day mini calendar */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              marginTop: "40px",
              width: "100%",
            }}
          >
            <span style={{ fontSize: "20px", color: "#cbd5e1", marginBottom: "16px" }}>
              Last 30 Days Consistency
            </span>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "10px",
                maxWidth: "600px",
                justifyContent: "center",
              }}
            >
              {last30Days.map((day) => (
                <div
                  key={day.dateStr}
                  style={{
                    width: "44px",
                    height: "44px",
                    borderRadius: "10px",
                    background: day.active ? "#22c55e" : "rgba(255,255,255,0.12)",
                    border: day.active
                      ? "2px solid #86efac"
                      : "1px solid rgba(255,255,255,0.18)",
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "24px",
            color: "#cbd5e1",
          }}
        >
          <span>Start your own BCom / BSc study streak</span>
          <span style={{ fontWeight: 700, color: "#ffffff" }}>skillprep.in</span>
        </div>
      </div>
    ),
    {
      width,
      height,
    }
  );
}
