import { NextResponse } from "next/server";
import { getCurrentUser, type StoredUser } from "@/lib/auth";
import {
  USERS_SET_KEY,
  quotaKey,
  todayKey,
  userKey,
} from "@/lib/config";
import { redis, redisPipeline, describeError } from "@/lib/redis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface AdminUserRow {
  email: string;
  role: string;
  createdAt: number;
  todayUsed: number;
}

/** 用户列表（含今日用量），仅管理员 */
export async function GET() {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }
    if (me.role !== "admin") {
      return NextResponse.json({ error: "需要管理员权限" }, { status: 403 });
    }

    const members = await redis<unknown>("SMEMBERS", USERS_SET_KEY);
    const emails = Array.isArray(members)
      ? members.filter((m): m is string => typeof m === "string" && !!m)
      : [];

    if (emails.length === 0) {
      return NextResponse.json({ users: [] });
    }

    const day = todayKey();
    const cmds: (string | number)[][] = [];
    for (const email of emails) {
      cmds.push(["GET", userKey(email)]);
      cmds.push(["GET", quotaKey(email, day)]);
    }

    const results = await redisPipeline(cmds);

    const users: AdminUserRow[] = [];
    for (let i = 0; i < emails.length; i++) {
      const email = emails[i];
      const rawUser = results[i * 2];
      const rawQuota = results[i * 2 + 1];

      if (typeof rawUser !== "string" || !rawUser) continue;

      let stored: Partial<StoredUser>;
      try {
        stored = JSON.parse(rawUser) as Partial<StoredUser>;
      } catch {
        continue;
      }

      const usedNum = Number(rawQuota ?? 0);

      users.push({
        email: typeof stored.email === "string" && stored.email ? stored.email : email,
        role: stored.role === "admin" ? "admin" : "user",
        createdAt: Number(stored.createdAt) || 0,
        todayUsed: Number.isFinite(usedNum) && usedNum > 0 ? Math.floor(usedNum) : 0,
      });
    }

    users.sort((a, b) => a.createdAt - b.createdAt);

    return NextResponse.json({ users });
  } catch (e) {
    return NextResponse.json({ error: describeError(e) }, { status: 500 });
  }
}
