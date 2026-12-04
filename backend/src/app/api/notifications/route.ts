import { NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, userNotifications } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const unreadOnly = url.searchParams.get("unreadOnly") === "true";

    const [unreadRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(userNotifications)
      .where(and(eq(userNotifications.userId, user.id), eq(userNotifications.isRead, false)));

    if (unreadOnly) {
      return NextResponse.json({ unreadCount: unreadRow?.count ?? 0 });
    }

    const list = await db
      .select()
      .from(userNotifications)
      .where(eq(userNotifications.userId, user.id))
      .orderBy(desc(userNotifications.createdAt))
      .limit(30);

    return NextResponse.json({
      unreadCount: unreadRow?.count ?? 0,
      notifications: list,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load notifications" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => ({}));
    if (body.id) {
      await db
        .update(userNotifications)
        .set({ isRead: true })
        .where(
          and(
            eq(userNotifications.id, Number(body.id)),
            eq(userNotifications.userId, user.id)
          )
        );
    } else {
      await db
        .update(userNotifications)
        .set({ isRead: true })
        .where(eq(userNotifications.userId, user.id));
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update notification" }, { status: 500 });
  }
}
