"use client";

import { useCallback, useEffect, useState } from "react";

const SIZES = ["512x512", "768x768", "1024x1024", "1024x1792", "1792x1024"];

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
        setStage("ready");

        const cfgRes = await fetch("/api/config", { cache: "no-store" });
        const cfgData: (Partial<PublicConfig> & { error?: string }) =
          await cfgRes.json().catch(() => ({}));

        if (!alive) return;

        if (!cfgRes.ok) {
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
        setModel(cfg.defaultModel || cfg.allowedModels[0] || "");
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

  if (stage === "loading") {
    return (
      <div className="center-screen">
        <div className="spinner" />
      </div>
    );
  }

  if (stage === "error" || !me) {
    return (
      <div className="center-screen">
        <div style={{ width: "100%", maxWidth: "420px" }}>
          <div className="glass-card">
            <div className="form-row">
              <div className="error-box">{fatal || "加载失败"}</div>
              <button className="btn-primary" onClick={() => window.location.reload()}>
                重试
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const quota = me.quota ?? { used: 0, limit: null, remaining: null };
  const isAdmin = me.isAdmin === true || me.role === "admin";

  const allowedModels = config?.allowedModels ?? [];
  const canSelectModel =
    config?.allowModelSelect === true && allowedModels.length > 0;
  const modelText =
    config === null
      ? "加载中…"
      : config.defaultModel || allowedModels[0] || "管理员未设置模型";

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">AI 图片生成器</div>
        <div className="topbar-right">
          <span className="user-email" title={me.email}>
            {me.email}
          </span>
          {isAdmin ? (
            <span className="badge badge-admin">管理员 · 不限次数</span>
          ) : (
            <span className="badge badge-user">
              今日剩余 {quota.remaining ?? 0}/{quota.limit ?? 0}
            </span>
          )}
          <button className="btn-sm" onClick={handleLogout}>
            退出
          </button>
        </div>
      </header>

      <main className="page-body">
        <div style={{ width: "100%", maxWidth: "520px" }}>
          <div className="glass-card">
            <div className="form-row">
              {/* 模型 */}
              <div>
                <div className="model-header">
                  <label className="label">选择模型</label>
                </div>

                {canSelectModel ? (
                  <select
                    className="field"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                  >
                    {allowedModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    className="field"
                    value={config === null ? "加载中…" : modelText}
                    readOnly
                    style={{ opacity: 0.7 }}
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
                  <label className="label" style={{ fontSize: "12px" }}>
                    尺寸
                  </label>
                  <select
                    className="field"
                    style={{ padding: "10px 12px", fontSize: "13px" }}
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                  >
                    {SIZES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" style={{ fontSize: "12px" }}>
                    数量
                  </label>
                  <input
                    className="field"
                    style={{ padding: "10px 12px", fontSize: "13px" }}
                    type="number"
                    min={1}
                    max={isAdmin ? 4 : 1}
                    readOnly={!isAdmin}
                    value={isAdmin ? n : 1}
                    onChange={(e) => setN(Number(e.target.value) || 1)}
                  />
                </div>
                <div>
                  <label className="label" style={{ fontSize: "12px" }}>
                    Steps
                  </label>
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

              {/* 未配置提示 */}
              {config !== null && !config.configured && (
                <div className="notice-bar">
                  后台尚未配置生图 API，请联系管理员
                </div>
              )}
              {configError && <div className="error-box">{configError}</div>}

              {/* 错误提示 */}
              {error && <div className="error-box">{error}</div>}

              {/* 生成按钮 */}
              <button
                className="btn-primary"
                onClick={handleGenerate}
                disabled={loading || !config?.configured || !model}
              >
                {loading ? "生成中…" : "✨ 生成图片"}
              </button>

              {!isAdmin && (
                <p className="hint">
                  今日已生成 {quota.used ?? 0} 次，剩余 {quota.remaining ?? 0}/
                  {quota.limit ?? 0} 次
                </p>
              )}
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
                const src =
                  img.url ??
                  (img.b64_json ? `data:image/png;base64,${img.b64_json}` : null);
                if (!src) return null;
                return (
                  <div key={i} className="result-card">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={`生成图 ${i + 1}`} className="gen-img" />
                    <a
                      href={src}
                      download={`generated-${i + 1}.png`}
                      className="download-link"
                    >
                      ↓ 下载图片{images.length > 1 ? ` ${i + 1}` : ""}
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* 后台入口：仅管理员可见 */}
      {isAdmin && (
        <a href="/admin" className="admin-gear" title="后台管理">
          ⚙
        </a>
      )}
    </div>
  );
}
