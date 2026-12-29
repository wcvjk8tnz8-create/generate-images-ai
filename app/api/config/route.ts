import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { describeError } from "@/lib/redis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 公开配置：不返回 apiKey / baseUrl */
export async function GET() {
  try {
    const config = await getConfig();
    const configured = Boolean(config.baseUrl && config.apiKey);

    if (!configured) {
      return NextResponse.json({
        configured: false,
        allowedModels: [],
        allowModelSelect: false,
        defaultModel: "",
      });
    }

    return NextResponse.json({
      configured: true,
      allowedModels: config.allowedModels,
      allowModelSelect: config.allowModelSelect,
      defaultModel: config.defaultModel,
    });
  } catch (e) {
    return NextResponse.json({ error: describeError(e) }, { status: 500 });
  }
}
