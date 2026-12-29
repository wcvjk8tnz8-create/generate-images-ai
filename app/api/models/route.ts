import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { baseUrl, apiKey } = await req.json();
    if (!baseUrl || !apiKey) {
      return NextResponse.json({ error: "缺少 baseUrl 或 apiKey" }, { status: 400 });
    }

    const url = baseUrl.replace(/\/$/, "") + "/models";
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });

    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json({ error: `${res.status}: ${text}` }, { status: res.status });
    }

    const data = await res.json();
    // 兼容 OpenAI 格式 { data: [{id}] } 和原始数组
    const list: { id: string }[] = Array.isArray(data) ? data : (data.data ?? []);
    const ids = list.map((m) => m.id).filter(Boolean);
    return NextResponse.json({ models: ids });
  } catch (e: unknown) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
