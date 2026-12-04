import { NextResponse } from "next/server";
import { AuthError, requireUser } from "@/lib/auth/session";
import { getUserPlan } from "@/lib/billing";

export async function GET() {
  try {
    const user = await requireUser();
    const plan = await getUserPlan(user.id);
    return NextResponse.json({
      plan,
      unlimited: true,
      limits: {
        testsPerDay: null,
        aiPerDay: null,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load access status" }, { status: 500 });
  }
}
