"use client";

import { useCallback, useEffect, useState } from "react";

import { Studio } from './_ui/studio';
import { WaitPage, Masthead, Colophon } from './_ui/edition';

import type { HistoryRecord, HistoryReceipt } from '@/lib/history-types';

const SIZES = ["512x512", "768x768", "1024x1024", "1024x1792", "1792x1024", "1024x1536", "1536x1024"];

interface Quota {
  used: number;
  limit: number | null;
  remaining: number | null;
  unlimited?: boolean;
}

interface Me {
  email: string;
  role: "admin" | "user";
  isAdmin: boolean;
  quota: Quota;
}

interface PublicConfig {
  configured: boolean;
  allowedModels: string[];
  allowModelSelect: boolean;
  defaultModel: string;
}

interface GeneratedImage {
  url?: string;
  b64_json?: string;
}

// 同源请求正常不会出现 Load failed，但网络断开时代码层面仍然是 Safari 的 "Load failed"
function describeFetchError(e: unknown): string {
  const msg = String(e);
  if (/Load failed|Failed to fetch|NetworkError|Network request failed/i.test(msg)) {
    return `网络请求失败，请检查网络连接后重试。\n原始错误：${msg}`;
  }
  return `请求失败：${msg}`;
}

export default function Home() {
  const [stage, setStage] = useState<"loading" | "ready" | "error">("loading");
  const [fatal, setFatal] = useState("");

  const [me, setMe] = useState<Me | null>(null);
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [configError, setConfigError] = useState("");

  const [model, setModel] = useState("");
  const [prompt, setPrompt] = useState("");
  const [negPrompt, setNegPrompt] = useState("");
  const [size, setSize] = useState("1024x1024");
  const [n, setN] = useState(1);
  const [steps, setSteps] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [caption, setCaption] = useState("");
  const [archiveNote, setArchiveNote] = useState("");
  const [reuseNote, setReuseNote] = useState("");
  const [images, setImages] = useState<GeneratedImage[]>([]);

  // 登录态校验 + 拉取公开配置
  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        const meRes = await fetch("/api/auth/me", { cache: "no-store" });

        if (meRes.status === 401) {
          window.location.href = "/login";
          return;
        }

        const meData: (Partial<Me> & { error?: string }) = await meRes
          .json()
          .catch(() => ({}));

        if (!meRes.ok) {
          if (alive) {
            setFatal(meData.error || `加载用户信息失败（HTTP ${meRes.status}）`);
            setStage("error");
          }
          return;
        }

        if (!alive) return;
        setMe(meData as Me);

        const cfgRes = await fetch("/api/config", { cache: "no-store" });
        const cfgData: (Partial<PublicConfig> & { error?: string }) =
          await cfgRes.json().catch(() => ({}));

        if (!alive) return;

        if (!cfgRes.ok) {
          setStage("ready");
          setConfigError(cfgData.error || `加载配置失败（HTTP ${cfgRes.status}）`);
          setConfig({
            configured: false,
            allowedModels: [],
            allowModelSelect: false,
            defaultModel: "",
          });
          return;
        }

        const cfg: PublicConfig = {
          configured: cfgData.configured === true,
          allowedModels: Array.isArray(cfgData.allowedModels)
            ? cfgData.allowedModels.filter(
                (m): m is string => typeof m === "string"
              )
            : [],
          allowModelSelect: cfgData.allowModelSelect === true,
          defaultModel:
            typeof cfgData.defaultModel === "string" ? cfgData.defaultModel : "",
        };
        setConfig(cfg);
        const currentModel = cfg.defaultModel || cfg.allowedModels[0] || "";
        setModel(currentModel);
        // A reuse link carries only an opaque ID, never the prompt or image bytes.
        const reuse = new URLSearchParams(window.location.search).get('reuse');
        if (reuse) {
          try {
            if (!/^\d{13}-[a-f0-9]{32}$/.test(reuse)) throw new Error('invalid id');
            const resp = await fetch(`/api/history/${encodeURIComponent(reuse)}`, {cache:'no-store'});
            if (!alive) return;
            if (resp.status === 401) { window.location.replace('/login'); return; }
            if (!resp.ok) throw new Error('unavailable');
            const {record:r} = await resp.json() as {record:HistoryRecord};
            if (!alive) return;
            setPrompt(r.prompt); setNegPrompt(r.negativePrompt); setN(1);
            if (SIZES.includes(r.size)) setSize(r.size);
            setSteps(r.steps === null ? '' : String(r.steps));
            const keepModel = cfg.allowModelSelect && cfg.allowedModels.includes(r.model);
            if (keepModel) setModel(r.model);
            setReuseNote(`已带回旧稿，尚未生成，不消耗额度。${!keepModel && currentModel !== r.model ? '原模型不在当前可选范围，已使用当前默认模型。' : ''}`);
          } catch { if (alive) setReuseNote('无法读取这条旧稿。你仍可重新填写，或从「我的图册」选择其他记录。'); }
        }
        if (alive) setStage('ready');
      } catch (e) {
        if (alive) {
          setFatal(describeFetchError(e));
          setStage("error");
        }
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // 即使失败也回登录页
    }
    window.location.href = "/login";
  }, []);

  const handleGenerate = useCallback(async () => {
    if (loading) return;

    if (!prompt.trim()) {
      setError("请输入提示词");
      return;
    }

    setLoading(true);
    setError("");
    setImages([]);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          negative_prompt: negPrompt.trim(),
          size,
          n: me?.isAdmin ? n : 1,
          steps: steps ? Number(steps) : undefined,
          model: model || undefined,
        }),
      });

      const data: {
        images?: GeneratedImage[];
        history?: HistoryReceipt;
        quota?: Quota;
        error?: string;
      } = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.quota) {
          setMe((prev) => (prev ? { ...prev, quota: data.quota as Quota } : prev));
        }
        setError(data.error || `请求失败（HTTP ${res.status}）`);
        return;
      }

      const imgs = Array.isArray(data.images) ? data.images : [];
      if (imgs.length === 0) {
        setError("API 返回成功但没有图片数据，请稍后重试");
        return;
      }

      setCaption(prompt.trim());
      setArchiveNote(data.history?.status === 'saved' ? '本次已收录到你的图册。' :
        data.history?.status === 'partial' ? '稿笺已收录，部分图片没有留存预览。建议现在下载原图。' :
        '本次出图成功，但图册保存未确认。请现在下载原图，不必重新生成。');
      setReuseNote('');
      setImages(imgs);
      if (data.quota) {
        setMe((prev) => (prev ? { ...prev, quota: data.quota as Quota } : prev));
      }
    } catch (e) {
      setError(describeFetchError(e));
    } finally {
      setLoading(false);
    }
  }, [loading, prompt, negPrompt, size, n, steps, model, me?.isAdmin]);

  if (stage === "loading") return <WaitPage text="正在打开创作台…" />;
  if (stage === "error" || !me) return <div className="edition"><Masthead section="创作台"/><main className="interleaf"><h1>未能打开创作台</h1><p role="alert" className="message error">{fatal || "加载失败"}</p><button className="button-sub" onClick={() => window.location.reload()}>重试</button></main><Colophon page="02"/></div>;
  return <Studio email={me.email} admin={me.isAdmin || me.role === "admin"} remaining={me.quota?.remaining ?? null} limit={me.quota?.limit ?? null}
    configured={Boolean(config?.configured)} pendingConfig={!config} configError={configError} allowed={config?.allowedModels ?? []} canSelect={Boolean(config?.allowModelSelect && config.allowedModels.length)}
    model={model} setModel={setModel} prompt={prompt} setPrompt={setPrompt} negative={negPrompt} setNegative={setNegPrompt}
    sizes={SIZES} size={size} setSize={setSize} n={n} setN={setN} steps={steps} setSteps={setSteps}
    busy={loading} error={error} images={images} caption={caption} archiveNote={archiveNote} reuseNote={reuseNote} generate={handleGenerate} logout={handleLogout} />;
}
