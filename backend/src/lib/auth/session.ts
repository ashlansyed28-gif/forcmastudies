import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db, sessions, users, userSettings, tracks } from "@/db";
import { generateRandomToken, hashToken } from "./crypto";

export const SESSION_COOKIE_NAME = "sp_session";
export const GUEST_COOKIE_NAME = "sp_guest";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const GUEST_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface AuthUser {
  id: number;
  email: string;
  role: "student" | "admin";
  emailVerifiedAt: Date | null;
  trackId: number | null;
  trackSlug: "bcom" | "bsc" | "cma" | null;
  semester: number | null;
  subjectsJson: number[];
  examDate: string | null;
  nickname: string | null;
  avatarId: string;
  referralCode: string;
  onboardingCompleted: boolean;
  timezone: string;
  theme: string;
}

export async function createSession(userId: number): Promise<void> {
  const rawToken = generateRandomToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const reqHeaders = await headers();
  const userAgent = reqHeaders.get("user-agent")?.slice(0, 255) ?? null;
  const ipAddress =
    reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    reqHeaders.get("x-real-ip") ??
    null;

  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt,
    userAgent,
    ipAddress,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const now = new Date();

  const rows = await db
    .select({
      user: users,
      settings: userSettings,
      track: tracks,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .leftJoin(userSettings, eq(users.id, userSettings.userId))
    .leftJoin(tracks, eq(users.trackId, tracks.id))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        gt(sessions.expiresAt, now),
        isNull(users.deletedAt)
      )
    )
    .limit(1);

  if (rows.length === 0) return null;
  const { user, settings, track } = rows[0];

  return {
    id: user.id,
    email: user.email,
    role: (user.role === "admin" ? "admin" : "student"),
    emailVerifiedAt: user.emailVerifiedAt,
    trackId: user.trackId,
    trackSlug:
      track?.slug === "bcom" || track?.slug === "bsc" || track?.slug === "cma"
        ? track.slug
        : null,
    semester: user.semester,
    subjectsJson: Array.isArray(user.subjectsJson) ? user.subjectsJson : [],
    examDate: user.examDate,
    nickname: user.nickname,
    avatarId: user.avatarId || "owl",
    referralCode: user.referralCode,
    onboardingCompleted: user.onboardingCompleted,
    timezone: settings?.timezone || "Asia/Kolkata",
    theme: settings?.theme || "system",
  };
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Authentication required", 401);
  }
  return user;
}

export async function requireAdmin(): Promise<AuthUser> {
  const user = await requireUser();
  if (user.role !== "admin") {
    throw new AuthError("Admin access required", 403);
  }
  return user;
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function revokeAllUserSessions(userId: number): Promise<void> {
  await db.delete(sessions).where(eq(sessions.userId, userId));
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

function signGuestId(guestId: string): string {
  const secret = process.env.AUTH_SECRET || "dev-fallback-secret-change-in-prod";
  const sig = crypto.createHmac("sha256", secret).update(guestId).digest("base64url");
  return `${guestId}.${sig}`;
}

function verifySignedGuestId(cookieVal: string): string | null {
  const idx = cookieVal.lastIndexOf(".");
  if (idx <= 0) return null;
  const guestId = cookieVal.slice(0, idx);
  const expected = signGuestId(guestId);
  if (cookieVal.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(cookieVal), Buffer.from(expected))) {
    return null;
  }
  return guestId;
}

export async function readGuestToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(GUEST_COOKIE_NAME)?.value;
  if (!raw) return null;
  return verifySignedGuestId(raw);
}

export async function getOrCreateGuestToken(): Promise<string> {
  const existing = await readGuestToken();
  if (existing) return existing;

  const guestId = generateRandomToken(24);
  const signed = signGuestId(guestId);
  const cookieStore = await cookies();
  cookieStore.set(GUEST_COOKIE_NAME, signed, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(Date.now() + GUEST_TTL_MS),
  });
  return guestId;
}

export async function clearGuestToken(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(GUEST_COOKIE_NAME);
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}
