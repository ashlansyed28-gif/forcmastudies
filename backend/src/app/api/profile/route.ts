import { NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db, users, userSettings, tracks, streakShares } from "@/db";
import { AuthError, requireUser, revokeAllUserSessions } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/crypto";
import { isValidTimeZone } from "@/lib/streak";

const updateProfileSchema = z.object({
  nickname: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
  avatarId: z.enum(["owl", "fox", "lion", "panda", "eagle", "lotus"]).optional(),
  trackSlug: z.enum(["bcom", "bsc", "cma"]).optional(),
  semester: z.coerce.number().int().min(1).max(6).optional(),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().or(z.literal("")),
  timezone: z.string().optional(),
  theme: z.enum(["system", "light", "dark"]).optional(),
  fontSizeScale: z.enum(["normal", "large", "xl"]).optional(),
  dailyStudyHours: z.coerce.number().int().min(1).max(16).optional(),
  emailRemindersOptIn: z.boolean().optional(),
  weeklyReportOptIn: z.boolean().optional(),
  onboardingTourCompleted: z.boolean().optional(),
  pushSubscriptionJson: z.record(z.unknown()).nullable().optional(),
  publicStreakEnabled: z.boolean().optional(),
  friendRequestsOptIn: z.boolean().optional(),
  leaderboardOptIn: z.boolean().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(100).optional(),
});

export async function GET() {
  try {
    const user = await requireUser();
    const [u] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, user.id))
      .limit(1);
    const [share] = await db
      .select()
      .from(streakShares)
      .where(eq(streakShares.userId, user.id))
      .limit(1);

    return NextResponse.json({
      profile: {
        email: u.email,
        role: u.role,
        emailVerified: Boolean(u.emailVerifiedAt),
        nickname: u.nickname,
        avatarId: u.avatarId,
        trackId: u.trackId,
        trackSlug: user.trackSlug,
        semester: u.semester,
        examDate: u.examDate,
        referralCode: u.referralCode,
        hasPassword: Boolean(u.passwordHash),
      },
      settings,
      streakShare: share ?? null,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load profile" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile update" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [dbUser] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);

    if (d.nickname) {
      const taken = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.nickname, d.nickname), ne(users.id, user.id)))
        .limit(1);
      if (taken.length > 0) {
        return NextResponse.json({ error: "Nickname is already taken" }, { status: 409 });
      }
    }

    let nextPasswordHash = dbUser.passwordHash;
    if (d.newPassword) {
      if (dbUser.passwordHash) {
        if (!d.currentPassword) {
          return NextResponse.json(
            { error: "Current password is required to set a new password" },
            { status: 400 }
          );
        }
        const ok = await verifyPassword(d.currentPassword, dbUser.passwordHash);
        if (!ok) {
          return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
        }
      }
      nextPasswordHash = await hashPassword(d.newPassword);
    }

    let nextTrackId = dbUser.trackId;
    if (d.trackSlug) {
      const [track] = await db
        .select()
        .from(tracks)
        .where(eq(tracks.slug, d.trackSlug))
        .limit(1);
      if (track) nextTrackId = track.id;
    }

    await db
      .update(users)
      .set({
        nickname: d.nickname ?? dbUser.nickname,
        avatarId: d.avatarId ?? dbUser.avatarId,
        trackId: nextTrackId,
        semester: d.semester ?? dbUser.semester,
        examDate: d.examDate === undefined ? dbUser.examDate : d.examDate || null,
        passwordHash: nextPasswordHash,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    const settingsUpdate: Record<string, unknown> = { updatedAt: new Date() };
    if (d.timezone && isValidTimeZone(d.timezone)) settingsUpdate.timezone = d.timezone;
    if (d.theme) settingsUpdate.theme = d.theme;
    if (d.fontSizeScale) settingsUpdate.fontSizeScale = d.fontSizeScale;
    if (typeof d.dailyStudyHours === "number") settingsUpdate.dailyStudyHours = d.dailyStudyHours;
    if (typeof d.emailRemindersOptIn === "boolean") {
      settingsUpdate.emailRemindersOptIn = d.emailRemindersOptIn;
    }
    if (typeof d.weeklyReportOptIn === "boolean") {
      settingsUpdate.weeklyReportOptIn = d.weeklyReportOptIn;
    }
    if (typeof d.onboardingTourCompleted === "boolean") {
      settingsUpdate.onboardingTourCompleted = d.onboardingTourCompleted;
    }
    if (d.pushSubscriptionJson !== undefined) {
      settingsUpdate.pushSubscriptionJson = d.pushSubscriptionJson;
    }
    if (typeof d.publicStreakEnabled === "boolean") {
      settingsUpdate.publicStreakEnabled = d.publicStreakEnabled;
      await db
        .update(streakShares)
        .set({ isPublic: d.publicStreakEnabled })
        .where(eq(streakShares.userId, user.id));
    }
    if (typeof d.friendRequestsOptIn === "boolean") {
      settingsUpdate.friendRequestsOptIn = d.friendRequestsOptIn;
    }
    if (typeof d.leaderboardOptIn === "boolean") {
      settingsUpdate.leaderboardOptIn = d.leaderboardOptIn;
    }

    await db.update(userSettings).set(settingsUpdate).where(eq(userSettings.userId, user.id));

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Profile PATCH error:", err);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const user = await requireUser();
    await revokeAllUserSessions(user.id);
    // Cascading foreign keys wipe settings, attempts, activity_log, bookmarks, retry_queue, streaks, shares, xp_events
    await db.delete(users).where(eq(users.id, user.id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Account delete error:", err);
    return NextResponse.json({ error: "Failed to delete account" }, { status: 500 });
  }
}
