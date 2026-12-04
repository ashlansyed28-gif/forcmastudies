import { NextResponse } from "next/server";
import { z } from "zod";
import { db, otpCodes } from "@/db";
import { hashToken } from "@/lib/auth/crypto";

const requestOtpSchema = z.object({
  phone: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
});

/**
 * Phone + OTP structure behind NEXT_PUBLIC_ENABLE_PHONE_OTP feature flag.
 * Disabled by default because SMS incurs per-message cost.
 */
export async function POST(req: Request) {
  if (process.env.NEXT_PUBLIC_ENABLE_PHONE_OTP !== "true") {
    return NextResponse.json(
      {
        error: "Phone OTP login is currently disabled. Please use Email or Google sign-in.",
        featureFlagDisabled: true,
      },
      { status: 503 }
    );
  }

  const body = await req.json();
  const parsed = requestOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid phone number" },
      { status: 400 }
    );
  }

  const otp = String(Math.floor(100000 + Math.random() * 900000));
  await db.insert(otpCodes).values({
    phone: `+91${parsed.data.phone}`,
    codeHash: hashToken(otp),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  return NextResponse.json({
    ok: true,
    message: "OTP pipeline ready (configure SMS provider to dispatch).",
  });
}
