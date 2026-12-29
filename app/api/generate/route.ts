import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { baseUrl, apiKey, model, prompt, size, n, steps } = await req.json();

    if (!baseUrl || !apiKey || !model || !prompt) {
      return NextResponse.json({ error: "缺少必填参数" }, { status: 400 });
    }

    const url = baseUrl.replace(/\/$/, "") + "/images/generations";

    const body: Record<string, unknown> = { model, prompt, n: n ?? 1, size: size ?? "1024x1024" };
    if (steps) body.steps = steps;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json({ error: `API 错误 ${res.status}: ${text}` }, { status: res.status });
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (e: unknown) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
