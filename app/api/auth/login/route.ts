import { NextRequest, NextResponse } from "next/server";
import { redis, describeError } from "@/lib/redis";
import {
  createSession,
  verifyPassword,
  type SessionUser,
  type StoredUser,
} from "@/lib/auth";
import { userKey } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = (await req.json()) as { email?: unknown; password?: unknown };
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }

  const email = String(body?.email ?? "")
    .trim()
    .toLowerCase();
  const password = String(body?.password ?? "");

  if (!email || email.length > 254 || !password || password.length > 256) {
    return NextResponse.json({ error: "邮箱或密码错误" }, { status: 401 });
  }

  try {
    const raw = await redis<string | null>("GET", userKey(email));
    if (!raw) {
      return NextResponse.json({ error: "邮箱或密码错误" }, { status: 401 });
    }

    let stored: StoredUser;
    try {
      stored = JSON.parse(raw) as StoredUser;
    } catch {
      return NextResponse.json({ error: "邮箱或密码错误" }, { status: 401 });
    }

    const ok = await verifyPassword(password, stored.passwordHash);
    if (!ok) {
      return NextResponse.json({ error: "邮箱或密码错误" }, { status: 401 });
    }

    await createSession(email);

    const user: SessionUser = {
      email: stored.email || email,
      role: stored.role === "admin" ? "admin" : "user",
    };
    return NextResponse.json({ ok: true, user });
  } catch (e) {
    return NextResponse.json({ error: describeError(e) }, { status: 500 });
  }
}
