import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";
import { db, authAccounts, users, userSettings, streaks } from "@/db";
import { generateShortCode } from "@/lib/auth/crypto";
import { createSession } from "@/lib/auth/session";
import { convertGuestAttemptsToUser } from "@/lib/auth/guest-convert";
import { logStudentActivity } from "@/lib/activity-logger";

export async function GET(req: Request) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  const cookieStore = await cookies();
  const savedState = cookieStore.get("sp_oauth_state")?.value;
  cookieStore.delete("sp_oauth_state");

  if (!code || !state || state !== savedState) {
    return NextResponse.redirect(`${appUrl}/login?error=Google+sign-in+failed`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${appUrl}/login?error=Google+OAuth+not+configured`);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${appUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(`${appUrl}/login?error=Google+token+exchange+failed`);
    }

    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = (await userInfoRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
    };

    if (!profile.sub || !profile.email) {
      return NextResponse.redirect(`${appUrl}/login?error=Could+not+read+Google+email`);
    }

    const email = profile.email.toLowerCase();
    const existingAccount = await db
      .select()
      .from(authAccounts)
      .where(
        and(eq(authAccounts.provider, "google"), eq(authAccounts.providerUserId, profile.sub))
      )
      .limit(1);

    let userId: number;
    let onboardingCompleted = false;

    if (existingAccount.length > 0) {
      userId = existingAccount[0].userId;
      const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      onboardingCompleted = Boolean(u?.onboardingCompleted);
    } else {
      const [existingUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (existingUser) {
        userId = existingUser.id;
        onboardingCompleted = existingUser.onboardingCompleted;
      } else {
        const now = new Date();
        const [newUser] = await db
          .insert(users)
          .values({
            email,
            role: "student",
            emailVerifiedAt: profile.email_verified ? now : null,
            ageConfirmedAt: now,
            referralCode: generateShortCode(8),
            onboardingCompleted: false,
          })
          .returning();

        userId = newUser.id;
        await db.insert(userSettings).values({
          userId,
          timezone: "Asia/Kolkata",
          dpdpConsentAt: now,
        });
        await db.insert(streaks).values({ userId });
      }

      await db.insert(authAccounts).values({
        userId,
        provider: "google",
        providerUserId: profile.sub,
      });
    }

    await createSession(userId);
    await convertGuestAttemptsToUser(userId, "Asia/Kolkata");
    await logStudentActivity(userId, "login", null, { method: "google" });

    return NextResponse.redirect(
      `${appUrl}${onboardingCompleted ? "/dashboard" : "/onboarding"}`
    );
  } catch (err) {
    console.error("Google OAuth error:", err);
    return NextResponse.redirect(`${appUrl}/login?error=Google+sign-in+error`);
  }
}
