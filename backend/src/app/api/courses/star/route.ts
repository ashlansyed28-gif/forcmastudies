import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, topicStars } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";

const starSchema = z.object({
  topicId: z.coerce.number().int().positive(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = starSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid topicId" }, { status: 400 });
    }

    const existing = await db
      .select()
      .from(topicStars)
      .where(
        and(eq(topicStars.userId, user.id), eq(topicStars.topicId, parsed.data.topicId))
      )
      .limit(1);

    if (existing.length > 0) {
      await db.delete(topicStars).where(eq(topicStars.id, existing[0].id));
      return NextResponse.json({ starred: false });
    }

    await db.insert(topicStars).values({
      userId: user.id,
      topicId: parsed.data.topicId,
    });

    return NextResponse.json({ starred: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to toggle topic star" }, { status: 500 });
  }
}
