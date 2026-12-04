import { cookies } from "next/headers";

export interface SessionUserPayload {
  id: number;
  email: string;
  role: "student" | "admin";
  trackSlug: "bcom" | "bsc" | "cma" | null;
  semester: number | null;
  nickname: string | null;
  avatarId: string;
  onboardingCompleted: boolean;
  fontSizeScale?: "normal" | "large" | "xl";
}

function getBackendBaseUrl(): string {
  return (process.env.BACKEND_URL || "http://localhost:4000").replace(/\/$/, "");
}

export async function fetchServerSessionUser(): Promise<SessionUserPayload | null> {
  try {
    const cookieStore = await cookies();
    const cookieHeader = cookieStore.toString();
    const res = await fetch(`${getBackendBaseUrl()}/api/auth/me`, {
      headers: cookieHeader ? { cookie: cookieHeader } : {},
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user: SessionUserPayload | null };
    return data.user ?? null;
  } catch {
    return null;
  }
}

export async function fetchPublicStreak(shareId: string): Promise<{
  nickname: string;
  referralCode: string;
  trackSlug: string;
  streakCount: number;
} | null> {
  try {
    const res = await fetch(
      `${getBackendBaseUrl()}/api/streak/public/${encodeURIComponent(shareId)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      share: {
        nickname: string;
        referralCode: string;
        trackSlug: string;
        streakCount: number;
      } | null;
    };
    return data.share ?? null;
  } catch {
    return null;
  }
}
