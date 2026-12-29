import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { baseUrl, apiKey } = await req.json().catch(() => ({}));

  if (!baseUrl || !apiKey) {
    return NextResponse.json({ error: "缺少 baseUrl 或 apiKey" }, { status: 400 });
  }

  const url = (baseUrl as string).replace(/\/$/, "") + "/models";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    console.log("[models] fetching:", url);
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      const text = await res.text();
      console.error(`[models] upstream error ${res.status}:`, text);
      return NextResponse.json({ error: `上游返回 ${res.status}: ${text.slice(0, 200)}` }, { status: res.status });
    }

    const data = await res.json();
    // 兼容 OpenAI 格式 { data: [{id}] } 和原始数组
    const list: { id: string }[] = Array.isArray(data) ? data : (data.data ?? []);
    const ids = list.map((m) => m.id).filter(Boolean);
    console.log("[models] got", ids.length, "models");
    return NextResponse.json({ models: ids });
  } catch (e: unknown) {
    clearTimeout(timer);
    const isTimeout = e instanceof Error && e.name === "AbortError";
    const msg = isTimeout
      ? "请求超时（15s），请检查 API 地址是否可访问"
      : String(e);
    console.error("[models] fetch error:", e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
