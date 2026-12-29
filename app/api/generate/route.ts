import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getConfig, quotaKey, QUOTA_TTL_SECONDS } from "@/lib/config";
import { redis, describeError } from "@/lib/redis";
import { RESERVE, RELEASE } from "@/lib/limits";
import { saveHistory } from "@/lib/history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const sizes = new Set(["512x512", "768x768", "1024x1024", "1024x1792", "1792x1024", "1536x1024", "1024x1536"]);
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

type ImageResult = {url: string} | {b64_json: string};
function imagesFrom(value: unknown): ImageResult[] {
  if (!Array.isArray(value)) return [];
  const images: ImageResult[] = [];
  for (const item of value) {
    if (typeof item?.b64_json === "string" && item.b64_json.trim()) images.push({b64_json: item.b64_json});
    else if (typeof item?.url === "string") {
      try { const u = new URL(item.url); if (u.protocol === "https:" && !u.username && !u.password) images.push({url: u.href}); } catch { /* skip malformed results */ }
    }
  }
  return images;
}

export async function POST(req: NextRequest) {
  let reserved: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const user = await getCurrentUser();
    if (!user) return fail("请先登录", 401);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return fail("请求格式错误", 400);
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    const negative = typeof body.negative_prompt === "string" ? body.negative_prompt.trim() : "";
    if (!prompt || prompt.length > 12000 || negative.length > 12000) return fail("请输入提示词，每项最多 12000 个字符", 400);
    const isAdmin = user.role === "admin";
    const n = Number(body.n ?? 1), size = body.size || "1024x1024";
    if (!Number.isInteger(n) || n < 1 || n > (isAdmin ? 4 : 1)) return fail(isAdmin ? "一次可生成 1–4 张" : "普通账号每次可生成 1 张", 400);
    if (!sizes.has(size)) return fail("不支持的图片尺寸", 400);
    const steps = body.steps == null || body.steps === "" ? null : Number(body.steps);
    if (steps !== null && (!Number.isInteger(steps) || steps < 1 || steps > 150)) return fail("步数应为 1–150 的整数", 400);
    const config = await getConfig();
    if (!config.baseUrl || !config.apiKey) return fail("后台尚未配置生图 API，请联系管理员", 400);
    const model = config.allowModelSelect && config.allowedModels.includes(body.model) ? body.model : config.defaultModel || config.allowedModels[0];
    if (!model) return fail("请先在后台设置可用模型", 400);
    let endpoint: URL;
    try { endpoint = new URL(config.baseUrl); } catch { return fail("后台 API 地址无效", 400); }
    if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) return fail("请在后台设置有效的 HTTPS API 基址", 400);
    endpoint.pathname = endpoint.pathname.replace(/\/+$/, "") + "/images/generations";

    const key = quotaKey(user.email), limit = config.dailyLimit;
    let used = 0;
    if (!isAdmin) {
      used = await redis<number>("EVAL", RESERVE, 1, key, limit, QUOTA_TTL_SECONDS);
      if (used < 0) return NextResponse.json({error: "今日次数已用完或正在生成中，北京时间零点重置", quota: {used: -used, limit, remaining: 0, unlimited: false}}, {status: 429});
      if (!Number.isInteger(used) || used < 1) return fail("无法预留额度，请稍后再试", 503);
      reserved = key;
    }

    const controller = new AbortController();
    timer = setTimeout(() => controller.abort(), 240_000);
    let images: ImageResult[];
    try {
      const res = await fetch(endpoint, {method: "POST", cache: "no-store", redirect: "error", signal: controller.signal,
        headers: {"Content-Type":"application/json", Authorization: `Bearer ${config.apiKey}`},
        body: JSON.stringify({model, prompt, n, size, ...(negative ? {negative_prompt: negative} : {}), ...(steps === null ? {} : {steps})})});
      if (!res.ok) return fail(`生图服务返回 HTTP ${res.status}，请检查后台模型或稍后再试`, 502);
      const data = await res.json();
      images = imagesFrom(data?.data).slice(0, n);
      if (!images.length) return fail("上游未返回有效图片", 502);
    } catch {
      return fail(controller.signal.aborted ? "生图服务超时，请稍后再试" : "无法从生图服务获取结果，请检查后台配置", controller.signal.aborted ? 504 : 502);
    }
    reserved = null; // successful images stay billable even if the optional album is unavailable
    const history = await saveHistory(user.email, {prompt, negativePrompt:negative, model, size, steps, images});
    return NextResponse.json({images, history, quota: {used, limit: isAdmin ? null : limit, remaining: isAdmin ? null : Math.max(0, limit-used), unlimited: isAdmin}});
  } catch (e) {
    return fail(describeError(e), 500);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    if (reserved !== null) {
      try { await redis("EVAL", RELEASE, 1, reserved); }
      catch { console.error("[quota] Could not release a failed generation reservation"); }
    }
  }
}
