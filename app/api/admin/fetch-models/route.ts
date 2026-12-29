import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getConfig } from '@/lib/config';
import { connection } from '@/lib/provider';
import { describeError } from '@/lib/redis';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const fail = (error: string, status: number) => NextResponse.json({error}, {status});

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return fail('未登录',401);
    if (user.role !== 'admin') return fail('需要管理员权限',403);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('请求格式错误',400);
    const conn = connection(body.baseUrl,body.apiKey,await getConfig());
    if ('error' in conn) return fail(conn.error!,400);
    const signal = AbortSignal.timeout(15_000);
    try {
      const resp = await fetch(`${conn.baseUrl}/models`, {headers:{Authorization:`Bearer ${conn.apiKey}`},cache:'no-store',redirect:'error',signal});
      if (!resp.ok) return fail(`模型服务返回 HTTP ${resp.status}，请检查基址、Key 与模型权限`,502);
      const data = await resp.json();
      const list:unknown = Array.isArray(data) ? data : data?.data;
      const models = Array.isArray(list) ? list.map(m => typeof m === 'string' ? m : m?.id).filter((id): id is string => typeof id === 'string' && id.length > 0) : [];
      return NextResponse.json({models:[...new Set(models)]});
    } catch { return fail(signal.aborted ? '获取模型超时' : '无法读取模型列表，请检查 API 地址或手动添加模型',502); }
  } catch (e) { return fail(describeError(e),500); }
}
