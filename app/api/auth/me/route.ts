import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getConfig, quotaKey, DEFAULT_DAILY_LIMIT } from "@/lib/config";
import { redis, describeError } from "@/lib/redis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function toCount(raw: unknown): number {
  const n = Number(raw ?? 0);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const used = toCount(await redis<string | null>("GET", quotaKey(user.email)));

    if (user.role === "admin") {
      return NextResponse.json({
        email: user.email,
        role: "admin",
        isAdmin: true,
        quota: { used, limit: null, remaining: null, unlimited: true },
      });
    }

    const config = await getConfig();
    const limit = config.dailyLimit ?? DEFAULT_DAILY_LIMIT;
    const remaining = Math.max(0, limit - used);

    return NextResponse.json({
      email: user.email,
      role: user.role,
      isAdmin: false,
      quota: { used, limit, remaining, unlimited: false },
    });
  } catch (e) {
    return NextResponse.json({ error: describeError(e) }, { status: 500 });
  }
}
