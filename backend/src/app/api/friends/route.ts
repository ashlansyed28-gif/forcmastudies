import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { z } from "zod";
import { db, friends, users, streaks, userSettings, tracks } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { getEffectiveDisplayStreak } from "@/lib/streak";

export async function GET() {
  try {
    const user = await requireUser();

    const rows = await db
      .select()
      .from(friends)
      .where(or(eq(friends.requesterId, user.id), eq(friends.addresseeId, user.id)));

    const otherUserIds = Array.from(
      new Set(rows.map((r) => (r.requesterId === user.id ? r.addresseeId : r.requesterId)))
    );

    const friendDetails: Array<{
      friendshipId: number;
      status: string;
      direction: "incoming" | "outgoing";
      nickname: string;
      avatarId: string;
      trackSlug: string;
      currentStreak: number;
      longestStreak: number;
    }> = [];

    for (const row of rows) {
      const otherId = row.requesterId === user.id ? row.addresseeId : row.requesterId;
      const [other] = await db
        .select({
          user: users,
          streak: streaks,
          settings: userSettings,
          track: tracks,
        })
        .from(users)
        .leftJoin(streaks, eq(users.id, streaks.userId))
        .leftJoin(userSettings, eq(users.id, userSettings.userId))
        .leftJoin(tracks, eq(users.trackId, tracks.id))
        .where(eq(users.id, otherId))
        .limit(1);

      if (!other) continue;
      const tz = other.settings?.timezone || "Asia/Kolkata";
      const displayStreak = other.streak
        ? getEffectiveDisplayStreak(
            {
              currentStreak: other.streak.currentStreak,
              longestStreak: other.streak.longestStreak,
              lastActiveDate: other.streak.lastActiveDate,
              freezesAvailable: other.streak.freezesAvailable,
              lastFreezeAwardedAtStreak: other.streak.lastFreezeAwardedAtStreak,
            },
            new Date(),
            tz
          )
        : 0;

      friendDetails.push({
        friendshipId: row.id,
        status: row.status,
        direction: row.requesterId === user.id ? "outgoing" : "incoming",
        nickname: other.user.nickname || "Student",
        avatarId: other.user.avatarId || "owl",
        trackSlug: other.track?.slug || "bcom",
        currentStreak: row.status === "accepted" ? displayStreak : 0,
        longestStreak: row.status === "accepted" ? other.streak?.longestStreak ?? 0 : 0,
      });
    }

    return NextResponse.json({
      friends: friendDetails,
      count: otherUserIds.length,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load friends" }, { status: 500 });
  }
}

const addSchema = z.object({
  nicknameOrCode: z.string().trim().min(3).max(40),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = addSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid nickname or invite code" }, { status: 400 });
    }

    const query = parsed.data.nicknameOrCode.replace(/^@/, "").trim();
    const [target] = await db
      .select({
        user: users,
        settings: userSettings,
      })
      .from(users)
      .leftJoin(userSettings, eq(users.id, userSettings.userId))
      .where(or(eq(users.nickname, query), eq(users.referralCode, query.toUpperCase())))
      .limit(1);

    if (!target) {
      return NextResponse.json({ error: "No student found with that nickname or code" }, { status: 404 });
    }

    if (target.user.id === user.id) {
      return NextResponse.json({ error: "You cannot add yourself" }, { status: 400 });
    }

    if (target.settings && !target.settings.friendRequestsOptIn) {
      return NextResponse.json(
        { error: "This student has disabled friend requests in privacy settings" },
        { status: 403 }
      );
    }

    const existing = await db
      .select()
      .from(friends)
      .where(
        or(
          and(eq(friends.requesterId, user.id), eq(friends.addresseeId, target.user.id)),
          and(eq(friends.requesterId, target.user.id), eq(friends.addresseeId, user.id))
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json({ error: "Friend request already exists" }, { status: 409 });
    }

    await db.insert(friends).values({
      requesterId: user.id,
      addresseeId: target.user.id,
      status: "pending",
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to send friend request" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const { friendshipId, action } = (await req.json()) as {
      friendshipId: number;
      action: "accept" | "remove";
    };

    const [row] = await db
      .select()
      .from(friends)
      .where(eq(friends.id, Number(friendshipId)))
      .limit(1);

    if (!row || (row.requesterId !== user.id && row.addresseeId !== user.id)) {
      return NextResponse.json({ error: "Friend record not found" }, { status: 404 });
    }

    if (action === "accept" && row.addresseeId === user.id) {
      await db
        .update(friends)
        .set({ status: "accepted" })
        .where(eq(friends.id, row.id));
      return NextResponse.json({ ok: true });
    }

    await db.delete(friends).where(eq(friends.id, row.id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update friend" }, { status: 500 });
  }
}
