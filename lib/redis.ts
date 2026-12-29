/**
 * Upstash Redis REST 客户端。
 * 不引入任何 npm 依赖，直接用 fetch 调 REST 接口。
 *
 * 需要环境变量：
 *   UPSTASH_REDIS_REST_URL
 *   UPSTASH_REDIS_REST_TOKEN
 */

const MISSING_ENV =
  "缺少 UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN 环境变量";

function getCredentials(): { url: string; token: string } {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    throw new Error(MISSING_ENV);
  }
  return { url: url.replace(/\/+$/, ""), token };
}

type UpstashResponse<T> = { result?: T; error?: string };

/** 发送一条 Redis 命令，例如 redis("GET", "user:a@loc.cc") */
export async function redis<T = unknown>(
  ...args: (string | number)[]
): Promise<T> {
  const { url, token } = getCredentials();

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Upstash 请求失败（HTTP ${res.status}）${text ? `: ${text.slice(0, 200)}` : ""}`
    );
  }

  const data = (await res.json()) as UpstashResponse<T>;
  if (data && data.error) {
    throw new Error(`Upstash 错误: ${data.error}`);
  }
  return (data ? data.result : undefined) as T;
}

/** 批量发送多条命令（一次网络往返），返回对应顺序的结果数组 */
export async function redisPipeline(
  cmds: (string | number)[][]
): Promise<unknown[]> {
  if (cmds.length === 0) return [];
  const { url, token } = getCredentials();

  const res = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(cmds),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Upstash pipeline 请求失败（HTTP ${res.status}）${text ? `: ${text.slice(0, 200)}` : ""}`
    );
  }

  const data: unknown = await res.json();
  if (!Array.isArray(data)) {
    throw new Error("Upstash pipeline 返回格式异常");
  }

  return data.map((item: unknown) => {
    if (item && typeof item === "object") {
      const obj = item as { result?: unknown; error?: string };
      if (obj.error) throw new Error(`Upstash 错误: ${obj.error}`);
      if ("result" in obj) return obj.result;
    }
    return item;
  });
}

/** 把异常转成给前端看的人话 */
export function describeError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg === MISSING_ENV) {
    return `数据库未配置：${msg}`;
  }
  // Database/upstream diagnostics may contain request arguments, including credentials.
  // Do not echo arbitrary service errors to users or logs.
  return "暂时无法处理请求，请稍后重试或请管理员检查 Upstash 连接";
}
