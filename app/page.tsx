"use client";

import { useState, useCallback } from "react";

const SIZES = ["512x512", "768x768", "1024x1024", "1024x1792", "1792x1024"];

interface GeneratedImage {
  url?: string;
  b64_json?: string;
}

export default function Home() {
  const [baseUrl, setBaseUrl] = useState("https://api.openai.com/v1");
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState("");
  const [fetchingModels, setFetchingModels] = useState(false);
  const [modelError, setModelError] = useState("");

  const [prompt, setPrompt] = useState("");
  const [size, setSize] = useState("1024x1024");
  const [n, setN] = useState(1);
  const [steps, setSteps] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [images, setImages] = useState<GeneratedImage[]>([]);

  const fetchModels = useCallback(async () => {
    setFetchingModels(true);
    setModelError("");
    setModels([]);
    setModel("");
    try {
      const res = await fetch("/api/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl, apiKey }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setModelError(data.error ?? "获取模型失败");
      } else {
        setModels(data.models);
        if (data.models.length > 0) setModel(data.models[0]);
      }
    } catch (e) {
      setModelError(String(e));
    } finally {
      setFetchingModels(false);
    }
  }, [baseUrl, apiKey]);

  const handleGenerate = useCallback(async () => {
    if (!prompt.trim()) { setError("请输入提示词"); return; }
    if (!model) { setError("请先获取并选择模型"); return; }
    setLoading(true);
    setError("");
    setImages([]);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl, apiKey, model, prompt, size, n, steps: steps ? Number(steps) : undefined }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setError(data.error ?? "生成失败");
      } else {
        const imgs: GeneratedImage[] = Array.isArray(data.data) ? data.data : [];
        setImages(imgs);
        if (imgs.length === 0) setError("API 返回成功但没有图片数据，请检查响应格式");
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [baseUrl, apiKey, model, prompt, size, n, steps]);

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* title */}
        <h1 className="text-3xl font-black text-white text-center mb-6 drop-shadow-lg tracking-tight">
          AI 图片生成器
        </h1>

        <div className="glass p-6 flex flex-col gap-5">

          {/* API base URL */}
          <div>
            <label className="block text-white/90 text-sm font-semibold mb-1.5">API 地址</label>
            <input
              className="field"
              placeholder="https://api.openai.com/v1"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
            />
          </div>

          {/* API Key */}
          <div>
            <label className="block text-white/90 text-sm font-semibold mb-1.5">API Key</label>
            <input
              className="field"
              type="password"
              placeholder="sk-..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </div>

          {/* fetch models */}
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <label className="text-white/90 text-sm font-semibold flex-1">选择模型</label>
              <button
                onClick={fetchModels}
                disabled={fetchingModels || !baseUrl || !apiKey}
                className="text-xs bg-white/20 hover:bg-white/30 disabled:opacity-40 text-white px-3 py-1 rounded-lg transition font-medium"
              >
                {fetchingModels ? "获取中…" : "获取模型列表"}
              </button>
            </div>
            {modelError && <p className="text-red-200 text-xs mb-1">{modelError}</p>}
            {models.length > 0 ? (
              <select className="field" value={model} onChange={(e) => setModel(e.target.value)}>
                {models.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            ) : (
              <input
                className="field"
                placeholder="填 API 地址和 Key 后点「获取模型列表」，或直接手动输入模型名"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
            )}
          </div>

          {/* prompt */}
          <div>
            <label className="block text-white/90 text-sm font-semibold mb-1.5">提示词</label>
            <textarea
              className="field resize-none h-24"
              placeholder="描述你想生成的图片内容…"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </div>

          {/* size + n + steps */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-white/90 text-xs font-semibold mb-1">尺寸</label>
              <select className="field text-sm py-2" value={size} onChange={(e) => setSize(e.target.value)}>
                {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-white/90 text-xs font-semibold mb-1">数量</label>
              <input
                className="field text-sm py-2"
                type="number"
                min={1} max={4}
                value={n}
                onChange={(e) => setN(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="block text-white/90 text-xs font-semibold mb-1">Steps（选填）</label>
              <input
                className="field text-sm py-2"
                type="number"
                min={1}
                placeholder="默认"
                value={steps}
                onChange={(e) => setSteps(e.target.value)}
              />
            </div>
          </div>

          {/* error */}
          {error && (
            <div className="bg-red-500/30 border border-red-300/50 rounded-xl px-4 py-3 text-red-100 text-sm break-all">
              {error}
            </div>
          )}

          {/* generate button */}
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-lg py-3 rounded-xl transition-all shadow-lg"
          >
            {loading ? "生成中…" : "✨ 生成图片"}
          </button>
        </div>

        {/* loading */}
        {loading && (
          <div className="glass mt-6 p-8 flex flex-col items-center gap-3">
            <div className="spinner" />
            <p className="text-white/80 text-sm">正在生成，请稍候…</p>
          </div>
        )}

        {/* results */}
        {images.length > 0 && (
          <div className="mt-6 flex flex-col gap-4">
            {images.map((img, i) => {
              const src = img.url ?? (img.b64_json ? `data:image/png;base64,${img.b64_json}` : null);
              if (!src) return null;
              return (
                <div key={i} className="glass p-3">
                  <img src={src} alt={`生成图 ${i + 1}`} className="gen-img" />
                  <a
                    href={src}
                    download={`generated-${i + 1}.png`}
                    className="mt-3 block text-center text-sm text-white/80 hover:text-white underline"
                  >
                    ↓ 下载图片 {images.length > 1 ? i + 1 : ""}
                  </a>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
