"use client";

import { useState, useCallback, useEffect } from "react";

const SIZES = ["512x512", "768x768", "1024x1024", "1024x1792", "1792x1024"];
const CONFIG_KEY = "ai_gen_admin_config";

interface AdminConfig {
  baseUrl: string;
  apiKey: string;
  allowedModels: string[];
  allowModelSelect: boolean;
  defaultModel: string;
}

interface GeneratedImage {
  url?: string;
  b64_json?: string;
}

// Safari 的 "Load failed" / Chrome 的 "Failed to fetch" 都没说原因，这里补上人话诊断
function describeFetchError(e: unknown, baseUrl: string): string {
  const msg = String(e);
  if (/Load failed|Failed to fetch|NetworkError|Network request failed/i.test(msg)) {
    return (
      `连不上 API 地址（${baseUrl}）。常见原因：\n` +
      `① 域名无法解析或已失效 —— 请在浏览器地址栏直接打开 ${baseUrl}/models 看能否访问；\n` +
      `② 该服务不允许浏览器跨域访问（CORS）—— 换支持 CORS 的地址，或改用服务端代理；\n` +
      `③ 地址拼写有误（比如少了 /v1）。\n` +
      `原始错误：${msg}`
    );
  }
  return `请求失败：${msg}`;
}

export default function Home() {
  const [adminConfig, setAdminConfig] = useState<AdminConfig | null>(null);
  const [configLoaded, setConfigLoaded] = useState(false);

  // 普通用户手动填写的字段（仅在无管理员配置时用）
  const [manualBaseUrl, setManualBaseUrl] = useState("https://api.openai.com/v1");
  const [manualApiKey, setManualApiKey] = useState("");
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

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (raw) {
        const cfg = JSON.parse(raw) as AdminConfig;
        if (cfg.baseUrl && cfg.apiKey) {
          setAdminConfig(cfg);
          if (cfg.defaultModel) setModel(cfg.defaultModel);
          return;
        }
      }
    } catch {
      // ignore
    } finally {
      setConfigLoaded(true);
    }
  }, []);

  // 确定实际使用的 baseUrl / apiKey
  const activeBaseUrl = adminConfig ? adminConfig.baseUrl : manualBaseUrl;
  const activeApiKey = adminConfig ? adminConfig.apiKey : manualApiKey;

  const fetchModels = useCallback(async () => {
    setFetchingModels(true);
    setModelError("");
    setModels([]);
    setModel("");
    try {
      const url = activeBaseUrl.replace(/\/$/, "") + "/models";
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${activeApiKey}` },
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
      setModelError(describeFetchError(e, activeBaseUrl));
    } finally {
      setFetchingModels(false);
    }
  }, [activeBaseUrl, activeApiKey]);

  const handleGenerate = useCallback(async () => {
    if (!prompt.trim()) { setError("请输入提示词"); return; }
    if (!model) { setError("请先获取并选择模型"); return; }
    setLoading(true);
    setError("");
    setImages([]);
    try {
      const url = activeBaseUrl.replace(/\/$/, "") + "/images/generations";
      const body: Record<string, unknown> = { model, prompt, n, size };
      if (negPrompt.trim()) body.negative_prompt = negPrompt.trim();
      if (steps) body.steps = Number(steps);

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${activeApiKey}`,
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
  }, [activeBaseUrl, activeApiKey, model, prompt, negPrompt, size, n, steps]);

  if (!configLoaded) {
    return <main style={{ minHeight: "100vh" }} />;
  }

  // 管理员已配置时，可用模型列表
  const adminModelList = adminConfig?.allowedModels ?? [];
  const showAdminModelSelect = !!adminConfig && adminConfig.allowModelSelect && adminModelList.length > 0;

  return (
    <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}>
      <div style={{ width: "100%", maxWidth: "520px" }}>
        <h1 className="title">AI 图片生成器</h1>

        <div className="glass-card">
          <div className="form-row">

            {/* 仅无管理员配置时显示 API 表单 */}
            {!adminConfig && (
              <>
                <div>
                  <label className="label">API 地址</label>
                  <input
                    className="field"
                    placeholder="https://api.openai.com/v1"
                    value={manualBaseUrl}
                    onChange={(e) => setManualBaseUrl(e.target.value)}
                  />
                </div>

                <div>
                  <label className="label">API Key</label>
                  <input
                    className="field"
                    type="password"
                    placeholder="sk-..."
                    value={manualApiKey}
                    onChange={(e) => setManualApiKey(e.target.value)}
                  />
                </div>
              </>
            )}

            {/* 模型选择 */}
            <div>
              <div className="model-header">
                <label className="label">选择模型</label>
                {/* 管理员配置了固定模型且不允许自选 → 不显示获取按钮 */}
                {(!adminConfig || adminConfig.allowModelSelect) && (
                  <button
                    className="btn-sm"
                    onClick={fetchModels}
                    disabled={fetchingModels || !activeBaseUrl || !activeApiKey}
                  >
                    {fetchingModels ? "获取中…" : "获取模型列表"}
                  </button>
                )}
              </div>
              {modelError && <p className="model-error">{modelError}</p>}

              {/* 管理员配置了白名单且允许自选 */}
              {showAdminModelSelect && (
                <select className="field" value={model} onChange={(e) => setModel(e.target.value)}>
                  {adminModelList.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              )}

              {/* 管理员配置了固定模型，不允许自选 */}
              {adminConfig && !adminConfig.allowModelSelect && (
                <input className="field" value={adminConfig.defaultModel} readOnly style={{ opacity: 0.7 }} />
              )}

              {/* 无管理员配置时，用获取到的列表或手动输入 */}
              {!adminConfig && (
                models.length > 0 ? (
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
                )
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

      {/* 后台入口：右下角小图标，不显眼 */}
      <a href="/admin" className="admin-gear" title="后台管理">⚙</a>
    </main>
  );
}
