import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, sponsorSlots } from "@/db";

export async function GET() {
  const slots = await db
    .select()
    .from(sponsorSlots)
    .where(eq(sponsorSlots.isActive, true));

  return NextResponse.json({ sponsors: slots });
}
