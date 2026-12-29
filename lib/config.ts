import { redis } from "./redis";

/** Redis key：整站配置（JSON 字符串） */
export const CONFIG_KEY = "config";
/** 已注册邮箱集合 */
export const USERS_SET_KEY = "users";
/** 注册计数器，用于判定第一个注册者 = 管理员 */
export const USER_COUNT_KEY = "user:count";
/** 每日额度默认值 */
export const DEFAULT_DAILY_LIMIT = 2;
/** 每日额度 key 的过期时间：2 天 */
export const QUOTA_TTL_SECONDS = 172800;

export interface AppConfig {
  baseUrl: string;
  apiKey: string;
  allowedModels: string[];
  allowModelSelect: boolean;
  defaultModel: string;
  dailyLimit: number;
}

export const EMPTY_CONFIG: AppConfig = {
  baseUrl: "",
  apiKey: "",
  allowedModels: [],
  allowModelSelect: false,
  defaultModel: "",
  dailyLimit: DEFAULT_DAILY_LIMIT,
};

/** 把任意来源的对象整理成合法的 AppConfig（缺字段/类型不对时给默认值） */
export function normalizeConfig(raw: unknown): AppConfig {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;

  const allowedModels = Array.isArray(src.allowedModels)
    ? Array.from(
        new Set(
          src.allowedModels
            .filter((m): m is string => typeof m === "string")
            .map((m) => m.trim())
            .filter(Boolean)
        )
      )
    : [];

  const rawLimit = Number(src.dailyLimit);
  const dailyLimit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.floor(rawLimit)
      : DEFAULT_DAILY_LIMIT;

  const defaultModel =
    typeof src.defaultModel === "string" ? src.defaultModel.trim() : "";
  const resolvedDefault =
    allowedModels.length === 0
      ? defaultModel
      : allowedModels.includes(defaultModel)
        ? defaultModel
        : allowedModels[0];

  return {
    baseUrl: typeof src.baseUrl === "string" ? src.baseUrl.trim() : "",
    apiKey: typeof src.apiKey === "string" ? src.apiKey.trim() : "",
    allowedModels,
    allowModelSelect: src.allowModelSelect === true,
    defaultModel: resolvedDefault,
    dailyLimit,
  };
}

/** 读配置；Redis 里没有就返回默认配置 */
export async function getConfig(): Promise<AppConfig> {
  const raw = await redis<string | null>("GET", CONFIG_KEY);
  if (!raw) return { ...EMPTY_CONFIG };
  try {
    return normalizeConfig(JSON.parse(raw));
  } catch {
    return { ...EMPTY_CONFIG };
  }
}

/** 保存配置 */
export async function saveConfig(config: AppConfig): Promise<void> {
  await redis("SET", CONFIG_KEY, JSON.stringify(config));
}

/** 北京时间的 YYYY-MM-DD */
export function todayKey(): string {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

/** 某用户当天的额度 key */
export function quotaKey(email: string, day: string = todayKey()): string {
  return `quota:${email}:${day}`;
}

/** 用户信息 key */
export function userKey(email: string): string {
  return `user:${email}`;
}
