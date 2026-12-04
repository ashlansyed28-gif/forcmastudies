"use client";

import React, { useEffect, useState } from "react";
import { UserPlus, Flame, Check, X } from "lucide-react";
import { AvatarBadge } from "@/components/ui/AvatarBadge";

interface FriendItem {
  friendshipId: number;
  status: string;
  direction: "incoming" | "outgoing";
  nickname: string;
  avatarId: string;
  trackSlug: string;
  currentStreak: number;
  longestStreak: number;
}

export default function FriendsPage() {
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/friends");
    const data = await res.json();
    setFriends(data.friends || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const res = await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nicknameOrCode: query }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not send request");
      return;
    }
    setMessage("Friend request sent!");
    setQuery("");
    load();
  }

  async function handleAction(friendshipId: number, action: "accept" | "remove") {
    await fetch("/api/friends", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ friendshipId, action }),
    });
    load();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Friend Streaks</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Opt-in accountability! Add classmates by nickname or referral code to see each other&apos;s
          streaks.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          required
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Enter friend's nickname or invite code..."
          className="flex-1 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3.5 text-sm"
        />
        <button
          type="submit"
          className="h-11 px-5 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shrink-0"
        >
          <UserPlus className="h-4 w-4" />
          Add Friend
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {message && <p className="text-sm text-green-600 font-semibold">{message}</p>}

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="font-bold text-base mb-3">Your Friends & Requests</h2>
        {friends.length === 0 ? (
          <p className="text-sm text-slate-500">
            No friends added yet. Share your streak link or add a friend by nickname above!
          </p>
        ) : (
          <div className="space-y-3">
            {friends.map((f) => (
              <div
                key={f.friendshipId}
                className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3.5"
              >
                <div className="flex items-center gap-3">
                  <AvatarBadge avatarId={f.avatarId} />
                  <div>
                    <p className="font-bold text-sm">@{f.nickname}</p>
                    <p className="text-xs text-slate-500 uppercase">{f.trackSlug}</p>
                  </div>
                </div>

                {f.status === "accepted" ? (
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 px-3 py-1 text-xs font-extrabold">
                      <Flame className="h-3.5 w-3.5" />
                      {f.currentStreak}d
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAction(f.friendshipId, "remove")}
                      className="text-xs text-slate-400 hover:text-red-600"
                    >
                      Remove
                    </button>
                  </div>
                ) : f.direction === "incoming" ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAction(f.friendshipId, "accept")}
                      className="h-9 px-3 rounded-lg bg-green-600 text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Check className="h-3.5 w-3.5" /> Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(f.friendshipId, "remove")}
                      className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-slate-500">Pending</span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
