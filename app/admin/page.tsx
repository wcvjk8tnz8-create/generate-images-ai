"use client";

import { useCallback, useEffect, useState } from "react";

interface AdminConfig {
  baseUrl: string;
  hasApiKey: boolean;
  allowedModels: string[];
  allowModelSelect: boolean;
  defaultModel: string;
  dailyLimit: number;
}

interface UserRow {
  email: string;
  role: string;
  createdAt: number;
  todayUsed: number;
}

type Stage = "loading" | "denied" | "ready" | "error";

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function formatTime(ms: number): string {
  if (!ms) return "—";
  try {
    return new Date(ms).toLocaleString("zh-CN", { hour12: false });
  } catch {
    return String(ms);
  }
}

export default function AdminPage() {
  const [stage, setStage] = useState<Stage>("loading");
  const [fatal, setFatal] = useState("");

  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [hasKey, setHasKey] = useState(false);
  const [manualModel, setManualModel] = useState("");
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [allowedModels, setAllowedModels] = useState<string[]>([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [modelError, setModelError] = useState("");
  const [allowModelSelect, setAllowModelSelect] = useState(true);
  const [defaultModel, setDefaultModel] = useState("");
  const [dailyLimit, setDailyLimit] = useState("2");

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);

  const [users, setUsers] = useState<UserRow[]>([]);
  const [usersError, setUsersError] = useState("");

  const loadUsers = useCallback(async () => {
    setUsersError("");
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const data: { users?: UserRow[]; error?: string } = await res
        .json()
        .catch(() => ({}));
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok) {
        setUsersError(data.error || `加载用户列表失败（HTTP ${res.status}）`);
        return;
      }
      setUsers(Array.isArray(data.users) ? data.users : []);
    } catch (e) {
      setUsersError(`加载用户列表失败：${errText(e)}`);
    }
  }, []);

  // 权限校验 + 回填配置
  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        const meRes = await fetch("/api/auth/me", { cache: "no-store" });

        if (meRes.status === 401) {
          window.location.href = "/login";
          return;
        }

        const meData: {
          role?: string;
          isAdmin?: boolean;
          error?: string;
        } = await meRes.json().catch(() => ({}));

        if (!meRes.ok) {
          if (alive) {
            setFatal(meData.error || `加载用户信息失败（HTTP ${meRes.status}）`);
            setStage("error");
          }
          return;
        }

        if (!(meData.isAdmin === true || meData.role === "admin")) {
          if (alive) setStage("denied");
          return;
        }

        const cfgRes = await fetch("/api/admin/config", { cache: "no-store" });
        const cfgData: (Partial<AdminConfig> & { error?: string }) = await cfgRes
          .json()
          .catch(() => ({}));

        if (!alive) return;

        if (cfgRes.status === 401) {
          window.location.href = "/login";
          return;
        }
        if (cfgRes.status === 403) {
          setStage("denied");
          return;
        }
        if (!cfgRes.ok) {
          setFatal(cfgData.error || `加载配置失败（HTTP ${cfgRes.status}）`);
          setStage("error");
          return;
        }

        const allowed = Array.isArray(cfgData.allowedModels)
          ? cfgData.allowedModels.filter(
              (m): m is string => typeof m === "string"
            )
          : [];

        setBaseUrl(typeof cfgData.baseUrl === "string" ? cfgData.baseUrl : "");
        setHasKey(cfgData.hasApiKey === true);
        setApiKey("");
        setAllowedModels(allowed);
        setAvailableModels(allowed);
        setAllowModelSelect(cfgData.allowModelSelect === true);
        setDefaultModel(
          typeof cfgData.defaultModel === "string" ? cfgData.defaultModel : ""
        );
        const limitNum = Number(cfgData.dailyLimit);
        setDailyLimit(
          String(Number.isFinite(limitNum) && limitNum >= 1 ? limitNum : 2)
        );
        setStage("ready");

        void loadUsers();
      } catch (e) {
        if (alive) {
          setFatal(`加载失败：${errText(e)}`);
          setStage("error");
        }
      }
    })();

    return () => {
      alive = false;
    };
  }, [loadUsers]);

  const fetchModels = useCallback(async () => {
    if (fetchingModels) return;
    if (!baseUrl.trim()) {
      setModelError("请先填写 API 地址");
      return;
    }
    setFetchingModels(true);
    setModelError("");
    try {
      const res = await fetch("/api/admin/fetch-models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: baseUrl.trim(), apiKey: apiKey.trim() }),
      });
      const data: { models?: string[]; error?: string } = await res
        .json()
        .catch(() => ({}));

      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok) {
        setModelError(data.error || `获取模型列表失败（HTTP ${res.status}）`);
        return;
      }

      const ids = Array.isArray(data.models)
        ? data.models.filter((m): m is string => typeof m === "string")
        : [];
      if (ids.length === 0) {
        setModelError("返回的模型列表为空");
        return;
      }

      setAvailableModels(ids);
      // 只保留仍在列表中的已勾选模型
      const kept = allowedModels.filter((m) => ids.includes(m));
      setAllowedModels(kept);
      if (!kept.includes(defaultModel)) {
        setDefaultModel(kept[0] ?? "");
      }
    } catch (e) {
      setModelError(`获取模型列表失败：${errText(e)}`);
    } finally {
      setFetchingModels(false);
    }
  }, [baseUrl, apiKey, allowedModels, defaultModel, fetchingModels]);

  const toggleModel = (id: string) => {
    setAllowedModels((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  };

  const handleSave = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    setSaveError("");
    setSaved(false);

    const nextDefault = allowedModels.includes(defaultModel)
      ? defaultModel
      : allowedModels[0] ?? "";
    const limitNum = Number(dailyLimit);
    const nextLimit =
      Number.isFinite(limitNum) && limitNum >= 1 ? Math.floor(limitNum) : 2;

    try {
      const res = await fetch("/api/admin/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl: baseUrl.trim().replace(/\/+$/, ""),
          apiKey: apiKey.trim(),
          allowedModels,
          allowModelSelect,
          defaultModel: nextDefault,
          dailyLimit: nextLimit,
        }),
      });
      const data: { ok?: boolean; error?: string } = await res
        .json()
        .catch(() => ({}));

      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok) {
        setSaveError(data.error || `保存失败（HTTP ${res.status}）`);
        return;
      }

      setDefaultModel(nextDefault);
      setHasKey(true);
      setApiKey("");
      setShowKey(false);
      setDailyLimit(String(nextLimit));
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      setSaveError(`保存失败：${errText(e)}`);
    } finally {
      setSaving(false);
    }
  }, [
    saving,
    baseUrl,
    apiKey,
    allowedModels,
    allowModelSelect,
    defaultModel,
    dailyLimit,
  ]);

  if (stage === "loading") {
    return (
      <div className="center-screen">
        <div className="spinner" />
      </div>
    );
  }

  if (stage === "denied") {
    return (
      <div className="center-screen">
        <div style={{ width: "100%", maxWidth: "380px" }}>
          <div className="glass-card">
            <div className="form-row">
              <h1 className="admin-title" style={{ textAlign: "center" }}>
                需要管理员权限
              </h1>
              <p className="hint">当前账号不是管理员，无法访问后台。</p>
              <a href="/" className="btn-primary" style={{ display: "block", textAlign: "center", textDecoration: "none" }}>
                ← 返回首页
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (stage === "error") {
    return (
      <div className="center-screen">
        <div style={{ width: "100%", maxWidth: "420px" }}>
          <div className="glass-card">
            <div className="form-row">
              <div className="error-box">{fatal || "加载失败"}</div>
              <button
                className="btn-primary"
                onClick={() => window.location.reload()}
              >
                重试
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a href="/" className="topbar-link">
          ← 返回
        </a>
        <h1 className="admin-title">后台管理</h1>
        <span className="topbar-spacer" />
      </header>

      <main className="page-body">
        <div style={{ width: "100%", maxWidth: "520px" }}>
          <div className="glass-card">
            <div className="form-row">
              <div className="section-title">API 接入</div>

              <div>
                <label className="label">API 地址</label>
                <input
                  className="field"
                  placeholder="https://api.openai.com/v1"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                />
              </div>

              <div>
                <label className="label">API Key</label>
                <div className="pw-input-wrap">
                  <input
                    className="field"
                    style={{ paddingRight: "64px" }}
                    type={showKey ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder={hasKey ? "已配置；留空沿用原 Key，换址需重填" : "输入此服务的 API Key"}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                  />
                  <button
                    type="button"
                    className="pw-toggle"
                    onClick={() => setShowKey((v) => !v)}
                  >
                    {showKey ? "隐藏" : "显示"}
                  </button>
                </div>
              </div>

              <div>
                <label className="label">模型白名单</label>
                <button
                  type="button"
                  className="btn-sm"
                  onClick={fetchModels}
                  disabled={fetchingModels}
                  style={{ marginLeft: "8px" }}
                >
                  {fetchingModels ? "获取中…" : "获取模型列表"}
                </button>
                {modelError && <p className="model-error">{modelError}</p>}
                <div className="model-header" style={{ marginTop: 12 }}>
                  <input className="field" aria-label="手动模型 ID" placeholder="或手动输入模型 ID" value={manualModel} onChange={e => setManualModel(e.target.value)} />
                  <button type="button" className="btn-sm" disabled={!manualModel.trim()} onClick={() => {
                    const id = manualModel.trim();
                    setAvailableModels(prev => [...new Set([...prev, id])]);
                    setAllowedModels(prev => [...new Set([...prev, id])]);
                    if (!defaultModel) setDefaultModel(id);
                    setManualModel("");
                  }}>添加</button>
                </div>
                {availableModels.length > 0 && (
                  <div className="model-check-list">
                    {availableModels.map((m) => (
                      <label key={m} className="model-check-item">
                        <input
                          type="checkbox"
                          checked={allowedModels.includes(m)}
                          onChange={() => toggleModel(m)}
                        />
                        <span>{m}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {allowedModels.length > 0 && (
                <div>
                  <label className="label">默认模型</label>
                  <select
                    className="field"
                    value={
                      allowedModels.includes(defaultModel)
                        ? defaultModel
                        : allowedModels[0]
                    }
                    onChange={(e) => setDefaultModel(e.target.value)}
                  >
                    {allowedModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <hr className="divider" />

              <div className="section-title">用户选项</div>

              <div className="toggle-row">
                <span className="toggle-label">允许用户自选模型</span>
                <button
                  type="button"
                  aria-label="toggle"
                  className={"toggle" + (allowModelSelect ? " on" : "")}
                  onClick={() => setAllowModelSelect((v) => !v)}
                />
              </div>

              <div>
                <label className="label">每日免费次数</label>
                <input
                  className="field"
                  type="number"
                  min={1}
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(e.target.value)}
                />
                <p className="pw-hint">普通用户每天可生成张数，管理员不限次数</p>
              </div>

              <hr className="divider" />

              {saveError && <div className="error-box">{saveError}</div>}
              {saved && <div className="success-bar">配置已保存</div>}

              <button
                className="btn-primary"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? "保存中…" : "保存配置"}
              </button>
            </div>
          </div>

          {/* 用户列表 */}
          <div className="glass-card" style={{ marginTop: "20px" }}>
            <div className="section-title">用户</div>
            {usersError && <div className="error-box">{usersError}</div>}
            {!usersError && users.length === 0 && (
              <p className="empty-text">还没有注册用户</p>
            )}
            {users.length > 0 && (
              <table className="user-table">
                <thead>
                  <tr>
                    <th>邮箱</th>
                    <th>角色</th>
                    <th>今日用量</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.email}>
                      <td>
                        {u.email}
                        <div className="pw-hint">{formatTime(u.createdAt)}</div>
                      </td>
                      <td>
                        <span
                          className={
                            "role-chip " +
                            (u.role === "admin" ? "role-admin" : "role-user")
                          }
                        >
                          {u.role === "admin" ? "管理员" : "普通用户"}
                        </span>
                      </td>
                      <td>{u.role === "admin" ? "不限" : u.todayUsed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <button
              type="button"
              className="btn-sm"
              style={{ marginTop: "12px" }}
              onClick={loadUsers}
            >
              刷新
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
