import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getConfig, saveConfig, normalizeConfig } from '@/lib/config';
import { connection } from '@/lib/provider';
import { describeError } from '@/lib/redis';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const fail = (error: string, status: number) => NextResponse.json({error}, {status});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return fail('未登录', 401);
    if (user.role !== 'admin') return fail('需要管理员权限', 403);
    const {apiKey, ...view} = await getConfig();
    return NextResponse.json({...view, hasApiKey: Boolean(apiKey)}, {headers:{'Cache-Control':'private, no-store'}});
  } catch (e) { return fail(describeError(e), 500); }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return fail('未登录', 401);
    if (user.role !== 'admin') return fail('需要管理员权限', 403);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('请求格式错误',400);
    const conn = connection(body.baseUrl, body.apiKey, await getConfig());
    if ('error' in conn) return fail(conn.error!, 400);
    const dailyLimit = Number(body.dailyLimit ?? 2);
    if (!Number.isSafeInteger(dailyLimit) || dailyLimit < 1 || dailyLimit > 10000) return fail('每日次数应为有效的正整数',400);
    const config = normalizeConfig({...conn, allowedModels:body.allowedModels, defaultModel:body.defaultModel, allowModelSelect:body.allowModelSelect, dailyLimit});
    if (!config.defaultModel) return fail('请至少配置一个生图模型',400);
    await saveConfig(config);
    return NextResponse.json({ok:true});
  } catch (e) { return fail(describeError(e), 500); }
}
