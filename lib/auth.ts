import { cookies } from "next/headers";
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { redis } from "./redis";

/** 登录 cookie 名 */
export const SESSION_COOKIE = "ai_session";
/** session 有效期：30 天 */
export const SESSION_TTL_SECONDS = 2592000;

export type Role = "admin" | "user";

/** Redis 里存的用户对象（user:{email}） */
export interface StoredUser {
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: number;
}

/** 对外暴露的最小用户信息 */
export interface SessionUser {
  email: string;
  role: Role;
}

function scryptAsync(
  password: string,
  salt: Buffer,
  keylen: number
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCb(password, salt, keylen, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

/** 生成 `${saltHex}:${scryptHex}`，盐 16 字节，派生 key 64 字节 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scryptAsync(password, salt, 64);
  return `${salt.toString("hex")}:${derived.toString("hex")}`;
}

/** 校验密码，使用 timingSafeEqual 防时序攻击 */
export async function verifyPassword(
  password: string,
  stored: string
): Promise<boolean> {
  if (!stored || typeof stored !== "string") return false;
  const parts = stored.split(":");
  if (parts.length !== 2) return false;

  const [saltHex, hashHex] = parts;
  try {
    const salt = Buffer.from(saltHex, "hex");
    const expected = Buffer.from(hashHex, "hex");
    if (salt.length === 0 || expected.length === 0) return false;
    const derived = await scryptAsync(password, salt, expected.length);
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/** 创建会话：写 Redis + 下发 cookie，返回 sid */
export async function createSession(email: string): Promise<string> {
  const sid = randomBytes(24).toString("hex");
  await redis("SET", `session:${sid}`, email, "EX", SESSION_TTL_SECONDS);

  const jar = await cookies();
  jar.set(SESSION_COOKIE, sid, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });

  return sid;
}

/** 销毁会话：删 Redis key + 清 cookie（失败不抛，避免登出卡住） */
export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const sid = jar.get(SESSION_COOKIE)?.value;

  if (sid) {
    try {
      await redis("DEL", `session:${sid}`);
    } catch {
      // 忽略：cookie 仍会被清掉
    }
  }

  jar.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
}

/** 当前登录用户；未登录 / 会话失效 / 用户被删 → null */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const sid = jar.get(SESSION_COOKIE)?.value;
  if (!sid || !/^[a-f0-9]{48}$/.test(sid)) return null;

  const email = await redis<string | null>("GET", `session:${sid}`);
  if (!email) return null;

  const raw = await redis<string | null>("GET", `user:${email}`);
  if (!raw) return null;

  try {
    const user = JSON.parse(raw) as StoredUser;
    return {
      email: typeof user.email === "string" && user.email ? user.email : email,
      role: user.role === "admin" ? "admin" : "user",
    };
  } catch {
    return null;
  }
}
