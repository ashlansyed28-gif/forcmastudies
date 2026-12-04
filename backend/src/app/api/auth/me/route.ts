import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, userSettings } from "@/db";
import { getCurrentUser } from "@/lib/auth/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null });
  }

  const [settings] = await db
    .select({ fontSizeScale: userSettings.fontSizeScale })
    .from(userSettings)
    .where(eq(userSettings.userId, user.id))
    .limit(1);

  return NextResponse.json({
    user: {
      ...user,
      fontSizeScale: settings?.fontSizeScale || "normal",
    },
  });
}
