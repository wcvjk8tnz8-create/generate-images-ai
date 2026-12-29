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
  const [negPrompt, setNegPrompt] = useState("");
  const [size, setSize] = useState("1024x1024");
  const [n, setN] = useState(1);
  const [steps, setSteps] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [images, setImages] = useState<GeneratedImage[]>([]);

  // 直接从浏览器发出，不过 Next.js 服务端中转
  const fetchModels = useCallback(async () => {
    setFetchingModels(true);
    setModelError("");
    setModels([]);
    setModel("");
    try {
      const url = baseUrl.replace(/\/$/, "") + "/models";
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!res.ok) {
        const text = await res.text();
        setModelError(`${res.status}: ${text.slice(0, 200)}`);
        return;
      }
      const data = await res.json();
      const list: { id: string }[] = Array.isArray(data) ? data : (data.data ?? []);
      const ids = list.map((m: { id: string }) => m.id).filter(Boolean);
      if (ids.length === 0) {
        setModelError("返回的模型列表为空");
        return;
      }
      setModels(ids);
      setModel(ids[0]);
    } catch (e) {
      setModelError(`请求失败：${String(e)}`);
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
      const url = baseUrl.replace(/\/$/, "") + "/images/generations";
      const body: Record<string, unknown> = {
        model,
        prompt,
        n,
        size,
      };
      if (negPrompt.trim()) body.negative_prompt = negPrompt.trim();
      if (steps) body.steps = Number(steps);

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
        setError(`API 错误 ${res.status}: ${text.slice(0, 400)}`);
        return;
      }

      const data = await res.json();
      const imgs: GeneratedImage[] = Array.isArray(data.data) ? data.data : [];
      if (imgs.length === 0) {
        setError("API 返回成功但没有图片数据，请检查响应格式");
        return;
      }
      setImages(imgs);
    } catch (e) {
      setError(`请求失败：${String(e)}`);
    } finally {
      setLoading(false);
    }
  }, [baseUrl, apiKey, model, prompt, negPrompt, size, n, steps]);

  return (
    <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}>
      <div style={{ width: "100%", maxWidth: "520px" }}>
        <h1 className="title">AI 图片生成器</h1>

        <div className="glass-card">
          <div className="form-row">

            {/* API 地址 */}
            <div>
              <label className="label">API 地址</label>
              <input
                className="field"
                placeholder="https://api.openai.com/v1"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
              />
            </div>

            {/* API Key */}
            <div>
              <label className="label">API Key</label>
              <input
                className="field"
                type="password"
                placeholder="sk-..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
            </div>

            {/* 模型选择 */}
            <div>
              <div className="model-header">
                <label className="label">选择模型</label>
                <button
                  className="btn-sm"
                  onClick={fetchModels}
                  disabled={fetchingModels || !baseUrl || !apiKey}
                >
                  {fetchingModels ? "获取中…" : "获取模型列表"}
                </button>
              </div>
              {modelError && <p className="model-error">{modelError}</p>}
              {models.length > 0 ? (
                <select className="field" value={model} onChange={(e) => setModel(e.target.value)}>
                  {models.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              ) : (
                <input
                  className="field"
                  placeholder="或直接手动输入模型名"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                />
              )}
            </div>

            {/* 提示词 */}
            <div>
              <label className="label">提示词</label>
              <textarea
                className="field"
                style={{ resize: "none", height: "96px" }}
                placeholder="描述你想生成的图片内容…"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
            </div>

            {/* 负向提示词 */}
            <div>
              <label className="label">负向提示词（选填）</label>
              <input
                className="field"
                placeholder="不希望出现的内容…"
                value={negPrompt}
                onChange={(e) => setNegPrompt(e.target.value)}
              />
            </div>

            {/* 尺寸 / 数量 / Steps */}
            <div className="form-row-3">
              <div>
                <label className="label" style={{ fontSize: "12px" }}>尺寸</label>
                <select className="field" style={{ padding: "10px 12px", fontSize: "13px" }} value={size} onChange={(e) => setSize(e.target.value)}>
                  {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="label" style={{ fontSize: "12px" }}>数量</label>
                <input
                  className="field"
                  style={{ padding: "10px 12px", fontSize: "13px" }}
                  type="number"
                  min={1} max={4}
                  value={n}
                  onChange={(e) => setN(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="label" style={{ fontSize: "12px" }}>Steps</label>
                <input
                  className="field"
                  style={{ padding: "10px 12px", fontSize: "13px" }}
                  type="number"
                  min={1}
                  placeholder="默认"
                  value={steps}
                  onChange={(e) => setSteps(e.target.value)}
                />
              </div>
            </div>

            {/* 错误提示 */}
            {error && <div className="error-box">{error}</div>}

            {/* 生成按钮 */}
            <button className="btn-primary" onClick={handleGenerate} disabled={loading}>
              {loading ? "生成中…" : "✨ 生成图片"}
            </button>

          </div>
        </div>

        {/* 加载中 */}
        {loading && (
          <div className="loading-card">
            <div className="spinner" />
            <p className="loading-text">正在生成，请稍候…</p>
          </div>
        )}

        {/* 结果 */}
        {images.length > 0 && (
          <div className="results-list">
            {images.map((img, i) => {
              const src = img.url ?? (img.b64_json ? `data:image/png;base64,${img.b64_json}` : null);
              if (!src) return null;
              return (
                <div key={i} className="result-card">
                  <img src={src} alt={`生成图 ${i + 1}`} className="gen-img" />
                  <a href={src} download={`generated-${i + 1}.png`} className="download-link">
                    ↓ 下载图片{images.length > 1 ? ` ${i + 1}` : ""}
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
