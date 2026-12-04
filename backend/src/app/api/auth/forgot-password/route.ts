import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, passwordResets, users } from "@/db";
import { generateRandomToken, hashToken } from "@/lib/auth/crypto";
import { sendPasswordResetEmail } from "@/lib/mail";

const schema = z.object({
  email: z.string().email(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase().trim();
    const [user] = await db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
      .limit(1);

    let devResetUrl: string | undefined;

    if (user) {
      const rawToken = generateRandomToken(32);
      await db.insert(passwordResets).values({
        userId: user.id,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
      });

      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const resetPath = `/reset-password?token=${encodeURIComponent(rawToken)}`;
      await sendPasswordResetEmail(user.email, `${appUrl}${resetPath}`);
      if (!process.env.RESEND_API_KEY) {
        devResetUrl = resetPath;
      }
    }

    return NextResponse.json({
      ok: true,
      message: "If an account exists with that email, a reset link has been sent.",
      devResetUrl,
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    return NextResponse.json({ error: "Could not process request" }, { status: 500 });
  }
}
