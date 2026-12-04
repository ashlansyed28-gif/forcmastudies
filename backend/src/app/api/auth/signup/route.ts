import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  db,
  users,
  userSettings,
  streaks,
  emailVerifications,
  referrals,
  tracks,
  xpEvents,
} from "@/db";
import { signupSchema } from "@/lib/validators";
import { generateRandomToken, generateShortCode, hashPassword, hashToken } from "@/lib/auth/crypto";
import { createSession } from "@/lib/auth/session";
import { convertGuestAttemptsToUser } from "@/lib/auth/guest-convert";
import { awardXp, logStudentActivity } from "@/lib/activity-logger";
import { sendVerificationEmail } from "@/lib/mail";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid signup data" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists. Try logging in." },
        { status: 409 }
      );
    }

    let trackId: number | null = null;
    if (parsed.data.preferredTrack) {
      const [trackRow] = await db
        .select({ id: tracks.id })
        .from(tracks)
        .where(eq(tracks.slug, parsed.data.preferredTrack))
        .limit(1);
      trackId = trackRow?.id ?? null;
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const now = new Date();
    const referralCode = generateShortCode(8);

    const [newUser] = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        role: "student",
        ageConfirmedAt: now,
        trackId,
        referralCode,
        onboardingCompleted: false,
      })
      .returning();

    await db.insert(userSettings).values({
      userId: newUser.id,
      timezone: "Asia/Kolkata",
      publicStreakEnabled: false,
      dpdpConsentAt: now,
    });

    await db.insert(streaks).values({
      userId: newUser.id,
      currentStreak: 0,
      longestStreak: 0,
      freezesAvailable: 0,
    });

    // Handle optional referral reward
    if (parsed.data.referralCode) {
      const refCode = parsed.data.referralCode.trim().toUpperCase();
      const [referrer] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.referralCode, refCode))
        .limit(1);

      if (referrer && referrer.id !== newUser.id) {
        await db.insert(referrals).values({
          referrerId: referrer.id,
          referredId: newUser.id,
          rewardGiven: true,
        });
        await awardXp(referrer.id, "referral_bonus", 50, String(newUser.id));
        await awardXp(newUser.id, "referral_welcome", 50, String(referrer.id));
      }
    }

    // Create email verification token
    const rawVerifyToken = generateRandomToken(32);
    await db.insert(emailVerifications).values({
      userId: newUser.id,
      tokenHash: hashToken(rawVerifyToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    await sendVerificationEmail(
      email,
      `${appUrl}/verify-email?token=${encodeURIComponent(rawVerifyToken)}`
    );

    await createSession(newUser.id);
    const convertedCount = await convertGuestAttemptsToUser(newUser.id, "Asia/Kolkata");
    await logStudentActivity(newUser.id, "login", null, { method: "signup" });

    // Award small starter XP if not already from referral
    await db.insert(xpEvents).values({
      userId: newUser.id,
      source: "account_created",
      points: 20,
    });

    return NextResponse.json({
      user: {
        id: newUser.id,
        email: newUser.email,
        onboardingCompleted: newUser.onboardingCompleted,
      },
      convertedGuestAttempts: convertedCount,
      devVerifyUrl:
        process.env.RESEND_API_KEY
          ? undefined
          : `/verify-email?token=${encodeURIComponent(rawVerifyToken)}`,
    });
  } catch (err) {
    console.error("Signup error:", err);
    return NextResponse.json({ error: "Could not complete signup" }, { status: 500 });
  }
}
