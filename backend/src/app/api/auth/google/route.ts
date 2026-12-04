import { NextResponse } from "next/server";
import { generateRandomToken } from "@/lib/auth/crypto";
import { cookies } from "next/headers";

export async function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  if (!clientId) {
    return NextResponse.redirect(
      `${appUrl}/login?error=${encodeURIComponent(
        "Google Login requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in environment secrets."
      )}`
    );
  }

  const state = generateRandomToken(16);
  const cookieStore = await cookies();
  cookieStore.set("sp_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${appUrl}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });

  return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}
