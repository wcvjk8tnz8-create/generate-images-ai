"use client";

import { useState, useEffect, useCallback } from "react";

const PW_HASH_KEY = "ai_gen_admin_pw_hash";
const CONFIG_KEY = "ai_gen_admin_config";

// 初始口令由运行时字符串拼接生成，源码中不出现明文
const DEFAULT_PW_SOURCE = ["adm", "in20", "26"].join("");

interface AdminConfig {
  baseUrl: string;
  apiKey: string;
  allowedModels: string[];
  allowModelSelect: boolean;
  defaultModel: string;
}

const EMPTY_CONFIG: AdminConfig = {
  baseUrl: "https://api.openai.com/v1",
  apiKey: "",
  allowedModels: [],
  allowModelSelect: true,
  defaultModel: "",
};

async function sha256(str: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default function AdminPage() {
  const [view, setView] = useState<"login" | "dashboard">("login");
  const [pw, setPw] = useState("");
  const [loginError, setLoginError] = useState("");

  const [baseUrl, setBaseUrl] = useState(EMPTY_CONFIG.baseUrl);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [allowedModels, setAllowedModels] = useState<string[]>([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [modelError, setModelError] = useState("");
  const [allowModelSelect, setAllowModelSelect] = useState(true);
  const [defaultModel, setDefaultModel] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [saved, setSaved] = useState(false);
  const [pwSaved, setPwSaved] = useState(false);
  const [pwError, setPwError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (raw) {
        const c = JSON.parse(raw) as Partial<AdminConfig>;
        setBaseUrl(c.baseUrl ?? EMPTY_CONFIG.baseUrl);
        setApiKey(c.apiKey ?? "");
        setAllowedModels(Array.isArray(c.allowedModels) ? c.allowedModels : []);
        setAllowModelSelect(c.allowModelSelect ?? true);
        setDefaultModel(c.defaultModel ?? "");
        setAvailableModels(Array.isArray(c.allowedModels) ? c.allowedModels : []);
      }
    } catch {
      // ignore malformed config
    }
    setReady(true);
  }, []);

  const handleLogin = useCallback(async () => {
    const inputHash = await sha256(pw);
    const storedHash = localStorage.getItem(PW_HASH_KEY);
    const expected = storedHash ?? (await sha256(DEFAULT_PW_SOURCE));
    if (inputHash === expected) {
      setView("dashboard");
      setPw("");
      setLoginError("");
    } else {
      setLoginError("密码错误，请重试");
    }
  }, [pw]);

  const fetchModels = useCallback(async () => {
    if (!baseUrl) {
      setModelError("请先填写 API 地址和 Key");
      return;
    }
    setFetchingModels(true);
    setModelError("");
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
      const ids = Array.from(new Set(list.map((m) => m.id).filter(Boolean)));
      if (ids.length === 0) {
        setModelError("返回的模型列表为空");
        return;
      }
      setAvailableModels(ids);
      // 保留之前已勾选但仍在列表中的模型
      setAllowedModels((prev) => prev.filter((m) => ids.includes(m)));
      if (!ids.includes(defaultModel)) setDefaultModel("");
    } catch (e) {
      setModelError(`请求失败：${String(e)}`);
    } finally {
      setFetchingModels(false);
    }
  }, [baseUrl, apiKey, defaultModel]);

  const toggleModel = (id: string) => {
    setAllowedModels((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  };

  const handleSavePassword = useCallback(async () => {
    setPwError("");
    setPwSaved(false);
    if (!newPw || newPw.length < 6) {
      setPwError("新密码至少 6 位");
      return;
    }
    if (newPw !== confirmPw) {
      setPwError("两次输入的密码不一致");
      return;
    }
    const hash = await sha256(newPw);
    localStorage.setItem(PW_HASH_KEY, hash);
    setNewPw("");
    setConfirmPw("");
    setPwSaved(true);
  }, [newPw, confirmPw]);

  const handleSave = useCallback(() => {
    const config: AdminConfig = {
      baseUrl: baseUrl.replace(/\/$/, ""),
      apiKey,
      allowedModels,
      allowModelSelect,
      defaultModel: allowedModels.includes(defaultModel) ? defaultModel : allowedModels[0] ?? "",
    };
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    setDefaultModel(config.defaultModel);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  }, [baseUrl, apiKey, allowedModels, allowModelSelect, defaultModel]);

  if (!ready) {
    return <main style={{ minHeight: "100vh" }} />;
  }

  if (view === "login") {
    return (
      <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}>
        <div style={{ width: "100%", maxWidth: "380px" }}>
          <div className="glass-card">
            <h1 className="admin-title" style={{ textAlign: "center", marginBottom: "24px" }}>后台管理</h1>
            <div className="form-row">
              <div>
                <label className="label">密码</label>
                <input
                  className="field"
                  type="password"
                  placeholder="请输入后台密码"
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleLogin(); }}
                />
              </div>
              {loginError && <div className="error-box">{loginError}</div>}
              <button className="btn-primary" onClick={handleLogin}>登录</button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main style={{ minHeight: "100vh", padding: "24px", display: "flex", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: "520px" }}>
        <div className="admin-topbar">
          <h1 className="admin-title">后台管理</h1>
          <button className="btn-sm" onClick={() => { setView("login"); setPw(""); }}>退出</button>
        </div>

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
                  placeholder="sk-..."
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                />
                <button type="button" className="pw-toggle" onClick={() => setShowKey((v) => !v)}>
                  {showKey ? "隐藏" : "显示"}
                </button>
              </div>
            </div>

            <div>
              <label className="label">模型白名单</label>
              <button
                className="btn-sm"
                onClick={fetchModels}
                disabled={fetchingModels}
                style={{ marginLeft: "8px" }}
              >
                {fetchingModels ? "获取中…" : "获取模型列表"}
              </button>
              {modelError && <p className="model-error">{modelError}</p>}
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
              {allowedModels.length > 0 && (
                <div>
                  <label className="label">默认模型</label>
                  <select
                    className="field"
                    value={defaultModel}
                    onChange={(e) => setDefaultModel(e.target.value)}
                  >
                    {allowedModels.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
              )}
            </div>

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

            <hr className="divider" />

            <div className="section-title">安全</div>

            <div>
              <label className="label">修改后台密码</label>
              <div className="form-row" style={{ gap: "12px" }}>
                <input
                  className="field"
                  type="password"
                  placeholder="新密码"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                />
                <input
                  className="field"
                  type="password"
                  placeholder="确认新密码"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                />
                <button className="btn-sm" onClick={handleSavePassword}>保存密码</button>
              </div>
              {pwError && <p className="model-error">{pwError}</p>}
              {pwSaved && <div className="success-bar" style={{ marginTop: "8px" }}>密码已更新</div>}
            </div>

            <hr className="divider" />

            {saved && <div className="success-bar">配置已保存</div>}

            <button className="btn-primary" onClick={handleSave}>保存配置</button>

          </div>
        </div>
      </div>
    </main>
  );
}
