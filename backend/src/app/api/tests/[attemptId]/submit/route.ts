import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, testAttempts } from "@/db";
import { getCurrentUser, readGuestToken } from "@/lib/auth/session";
import { finalizeTestAttempt, getAttemptResultDetails } from "@/lib/test-engine";

export async function POST(
  req: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
  try {
    const { attemptId: rawId } = await context.params;
    const attemptId = Number(rawId);
    if (!Number.isFinite(attemptId)) {
      return NextResponse.json({ error: "Invalid attempt ID" }, { status: 400 });
    }

    const user = await getCurrentUser();
    const guestToken = user ? null : await readGuestToken();

    const [attempt] = await db
      .select()
      .from(testAttempts)
      .where(eq(testAttempts.id, attemptId))
      .limit(1);

    const authorized =
      attempt &&
      ((user && attempt.userId === user.id) ||
        (!user && guestToken && attempt.guestToken === guestToken));

    if (!attempt || !authorized) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const isAuto = Boolean(body.auto) || Date.now() >= attempt.endsAt.getTime();
    await finalizeTestAttempt(
      attempt.id,
      isAuto ? "auto_submitted" : "submitted",
      user?.timezone || "Asia/Kolkata"
    );

    const details = await getAttemptResultDetails(attempt.id, user?.id ?? null);
    return NextResponse.json({ result: details });
  } catch (err) {
    console.error("Submit test error:", err);
    return NextResponse.json({ error: "Failed to submit test" }, { status: 500 });
  }
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
  try {
    const { attemptId: rawId } = await context.params;
    const attemptId = Number(rawId);
    if (!Number.isFinite(attemptId)) {
      return NextResponse.json({ error: "Invalid attempt ID" }, { status: 400 });
    }

    const user = await getCurrentUser();
    const guestToken = user ? null : await readGuestToken();

    const [attempt] = await db
      .select()
      .from(testAttempts)
      .where(eq(testAttempts.id, attemptId))
      .limit(1);

    const authorized =
      attempt &&
      ((user && attempt.userId === user.id) ||
        (!user && guestToken && attempt.guestToken === guestToken));

    if (!attempt || !authorized) {
      return NextResponse.json({ error: "Result not found" }, { status: 404 });
    }

    if (attempt.status === "in_progress") {
      if (Date.now() >= attempt.endsAt.getTime()) {
        await finalizeTestAttempt(
          attempt.id,
          "auto_submitted",
          user?.timezone || "Asia/Kolkata"
        );
      } else {
        return NextResponse.json({ error: "Test still in progress", inProgress: true }, { status: 409 });
      }
    }

    const details = await getAttemptResultDetails(attempt.id, user?.id ?? null);
    return NextResponse.json({
      result: details,
      isGuest: !attempt.userId,
    });
  } catch (err) {
    console.error("Result GET error:", err);
    return NextResponse.json({ error: "Failed to load result" }, { status: 500 });
  }
}
