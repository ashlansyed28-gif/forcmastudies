import { NextResponse } from "next/server";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, passwordResets, sessions, users } from "@/db";
import { hashPassword, hashToken } from "@/lib/auth/crypto";

const schema = z.object({
  token: z.string().min(10),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const tokenHash = hashToken(parsed.data.token);
    const now = new Date();
    const [resetRecord] = await db
      .select()
      .from(passwordResets)
      .where(
        and(
          eq(passwordResets.tokenHash, tokenHash),
          gt(passwordResets.expiresAt, now),
          isNull(passwordResets.usedAt)
        )
      )
      .limit(1);

    if (!resetRecord) {
      return NextResponse.json(
        { error: "This reset link is invalid or has expired." },
        { status: 400 }
      );
    }

    const newHash = await hashPassword(parsed.data.password);
    await db
      .update(users)
      .set({ passwordHash: newHash, updatedAt: now })
      .where(eq(users.id, resetRecord.userId));

    await db
      .update(passwordResets)
      .set({ usedAt: now })
      .where(eq(passwordResets.id, resetRecord.id));

    // Invalidate all existing sessions after password reset
    await db.delete(sessions).where(eq(sessions.userId, resetRecord.userId));

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Reset password error:", err);
    return NextResponse.json({ error: "Could not reset password" }, { status: 500 });
  }
}
