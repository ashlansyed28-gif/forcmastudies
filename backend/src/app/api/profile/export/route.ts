import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import {
  db,
  users,
  userSettings,
  activityLog,
  testAttempts,
  bookmarks,
  retryQueue,
  streaks,
  xpEvents,
} from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const format = url.searchParams.get("format") === "csv" ? "csv" : "json";

    const [profile] = await db
      .select({
        id: users.id,
        email: users.email,
        nickname: users.nickname,
        semester: users.semester,
        examDate: users.examDate,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, user.id))
      .limit(1);
    const [streak] = await db
      .select()
      .from(streaks)
      .where(eq(streaks.userId, user.id))
      .limit(1);

    const activities = await db
      .select()
      .from(activityLog)
      .where(eq(activityLog.userId, user.id))
      .orderBy(desc(activityLog.createdAt));

    const attempts = await db
      .select()
      .from(testAttempts)
      .where(eq(testAttempts.userId, user.id))
      .orderBy(desc(testAttempts.startedAt));

    const savedBookmarks = await db
      .select()
      .from(bookmarks)
      .where(eq(bookmarks.userId, user.id));

    const retries = await db
      .select()
      .from(retryQueue)
      .where(eq(retryQueue.userId, user.id));

    const xp = await db
      .select()
      .from(xpEvents)
      .where(eq(xpEvents.userId, user.id));

    if (format === "csv") {
      const header = "id,event_type,reference_id,metadata,created_at\n";
      const rows = activities
        .map((a) => {
          const meta = JSON.stringify(a.metadataJson || {}).replace(/"/g, '""');
          return `${a.id},"${a.eventType}","${a.referenceId ?? ""}","${meta}","${a.createdAt.toISOString()}"`;
        })
        .join("\n");

      return new NextResponse(header + rows, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="skillprep-activity-${user.id}.csv"`,
        },
      });
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      settings,
      streak,
      totalXpEvents: xp.length,
      xpEvents: xp,
      testAttempts: attempts,
      bookmarks: savedBookmarks,
      retryQueue: retries,
      activityLog: activities,
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="skillprep-my-data-${user.id}.json"`,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Export error:", err);
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
