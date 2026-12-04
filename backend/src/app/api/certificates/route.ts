import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, certificates, tracks } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await requireUser();
    const rows = await db
      .select({
        id: certificates.id,
        title: certificates.title,
        verifyCode: certificates.verifyCode,
        issuedAt: certificates.issuedAt,
        trackName: tracks.name,
      })
      .from(certificates)
      .innerJoin(tracks, eq(certificates.trackId, tracks.id))
      .where(eq(certificates.userId, user.id))
      .orderBy(desc(certificates.issuedAt));

    return NextResponse.json({ certificates: rows });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load certificates" }, { status: 500 });
  }
}
