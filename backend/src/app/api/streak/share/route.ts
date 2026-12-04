import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, streakShares, userSettings } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { generateRandomToken } from "@/lib/auth/crypto";

export async function GET() {
  try {
    const user = await requireUser();
    const [existing] = await db
      .select()
      .from(streakShares)
      .where(eq(streakShares.userId, user.id))
      .limit(1);

    return NextResponse.json({ share: existing ?? null });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load share settings" }, { status: 500 });
  }
}

const patchSchema = z.object({
  isPublic: z.boolean().optional(),
  regenerate: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => ({}));
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(streakShares)
      .where(eq(streakShares.userId, user.id))
      .limit(1);

    const newShareId = generateRandomToken(12);
    const now = new Date();

    if (!existing) {
      const isPublic = parsed.data.isPublic ?? false;
      const [created] = await db
        .insert(streakShares)
        .values({
          userId: user.id,
          shareId: newShareId,
          isPublic,
        })
        .returning();

      await db
        .update(userSettings)
        .set({ publicStreakEnabled: isPublic, updatedAt: now })
        .where(eq(userSettings.userId, user.id));

      return NextResponse.json({ share: created });
    }

    const nextPublic = parsed.data.isPublic ?? existing.isPublic;
    const nextShareId = parsed.data.regenerate ? newShareId : existing.shareId;

    const [updated] = await db
      .update(streakShares)
      .set({
        isPublic: nextPublic,
        shareId: nextShareId,
        revokedAt: nextPublic ? null : now,
      })
      .where(eq(streakShares.id, existing.id))
      .returning();

    await db
      .update(userSettings)
      .set({ publicStreakEnabled: nextPublic, updatedAt: now })
      .where(eq(userSettings.userId, user.id));

    return NextResponse.json({ share: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Streak share error:", err);
    return NextResponse.json({ error: "Failed to update streak share" }, { status: 500 });
  }
}
