import { NextRequest, NextResponse } from "next/server";
import { redis, describeError } from "@/lib/redis";
import { createSession, hashPassword } from "@/lib/auth";
import { REGISTER } from "@/lib/limits";
import { USER_COUNT_KEY, USERS_SET_KEY, userKey } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL_RE = /^[a-z0-9._%+-]+@loc\.cc$/;

export async function POST(req: NextRequest) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = (await req.json()) as { email?: unknown; password?: unknown };
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }

  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return NextResponse.json(
      { error: "仅支持 @loc.cc 邮箱注册" },
      { status: 400 }
    );
  }
  if (password.length < 6) {
    return NextResponse.json({ error: "密码至少 6 位" }, { status: 400 });
  }

  if (password.length > 256) {
    return NextResponse.json({ error: "密码过长" }, { status: 400 });
  }

  try {
    const passwordHash = await hashPassword(password);
    const result = await redis<number>("EVAL", REGISTER, 3,
      userKey(email), USER_COUNT_KEY, USERS_SET_KEY, email, passwordHash, Date.now());
    if (result === 0) return NextResponse.json({ error: "该邮箱已注册" }, { status: 409 });
    if (result !== 1 && result !== 2) throw new Error("注册未完成，请稍后重试");
    const role = result === 1 ? "admin" : "user";
    await createSession(email);

    return NextResponse.json({ ok: true, user: { email, role } });
  } catch (e) {
    return NextResponse.json({ error: describeError(e) }, { status: 500 });
  }
}
