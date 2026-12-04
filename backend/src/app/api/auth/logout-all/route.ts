import { NextResponse } from "next/server";
import { AuthError, requireUser, revokeAllUserSessions } from "@/lib/auth/session";

export async function POST() {
  try {
    const user = await requireUser();
    await revokeAllUserSessions(user.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to log out all devices" }, { status: 500 });
  }
}
