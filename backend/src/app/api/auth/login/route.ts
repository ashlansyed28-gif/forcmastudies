import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db, users, userSettings } from "@/db";
import { loginSchema } from "@/lib/validators";
import { verifyPassword } from "@/lib/auth/crypto";
import { createSession } from "@/lib/auth/session";
import {
  checkLoginRateLimit,
  clearLoginFailures,
  recordFailedLogin,
} from "@/lib/auth/rate-limit";
import { convertGuestAttemptsToUser } from "@/lib/auth/guest-convert";
import { logStudentActivity } from "@/lib/activity-logger";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid login input" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "local";
    const rateKey = `${email}:${ip}`;

    const rateStatus = await checkLoginRateLimit(rateKey);
    if (!rateStatus.allowed) {
      return NextResponse.json(
        {
          error: `Too many failed login attempts. Try again in ${Math.ceil(
            rateStatus.retryAfterSeconds / 60
          )} minute(s).`,
        },
        { status: 429 }
      );
    }

    const rows = await db
      .select({ user: users, settings: userSettings })
      .from(users)
      .leftJoin(userSettings, eq(users.id, userSettings.userId))
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
      .limit(1);

    const user = rows[0]?.user;
    if (!user || !user.passwordHash) {
      await recordFailedLogin(rateKey);
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      const failResult = await recordFailedLogin(rateKey);
      const message = failResult.locked
        ? "Account temporarily locked for 5 minutes due to repeated failed attempts."
        : "Invalid email or password";
      return NextResponse.json({ error: message }, { status: failResult.locked ? 429 : 401 });
    }

    await clearLoginFailures(rateKey);
    await createSession(user.id);

    const tz = rows[0]?.settings?.timezone || "Asia/Kolkata";
    const convertedCount = await convertGuestAttemptsToUser(user.id, tz);
    await logStudentActivity(user.id, "login", null, { method: "password" });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        onboardingCompleted: user.onboardingCompleted,
      },
      convertedGuestAttempts: convertedCount,
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Unable to log in right now" }, { status: 500 });
  }
}
