"use client";

import { useCallback, useEffect, useState } from "react";
import { Masthead, Colophon, FolioTitle, WaitPage } from "../_ui/edition";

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

  if (stage === "loading") return <WaitPage text="正在打开编辑部…" />;

  return (
    <div className="edition">
      <Masthead section="编辑部">
        <a className="text-link" href="/">返回创作页 <span aria-hidden="true">↗</span></a>
      </Masthead>
      <main>
        <FolioTitle kicker="03 / COLOPHON" title="编辑部" intro="设置图像生成服务、模型与每日配额，查阅注册用户的使用情况。" />
        {stage !== "ready" ? (
          <section className="admin-notice" aria-labelledby="admin-notice-title">
            <h2 className="section-heading" id="admin-notice-title">{stage === "denied" ? "需要管理员权限" : "无法打开编辑部"}</h2>
            {stage === "denied" ? <p>当前账号不是管理员，无法访问后台。</p> : (
              <>
                <p className="message error" role="alert">{fatal || "加载失败"}</p>
                <button className="button-sub" type="button" onClick={() => window.location.reload()}>重试</button>
              </>
            )}
          </section>
        ) : (
          <div className="admin-manual">
            <nav className="admin-index" aria-label="后台管理目录">
              <p className="kicker">管理手册 / 目录</p>
              <ol>
                <li><a href="#admin-service"><span>01</span>服务接入</a></li>
                <li><a href="#admin-models"><span>02</span>模型与配额</a></li>
                <li><a href="#admin-readers"><span>03</span>读者名册</a></li>
              </ol>
            </nav>
            <div className="admin-content">
              <section className="admin-section" aria-labelledby="admin-service">
                <h2 className="section-heading admin-heading" id="admin-service" tabIndex={-1}><span aria-hidden="true">01</span>服务接入</h2>
                <div className="admin-fields">
                  <div>
                    <label className="field-label" htmlFor="admin-url">API 地址</label>
                    <input className="field admin-code" id="admin-url" type="text" inputMode="url" autoCapitalize="none" spellCheck={false} aria-describedby="admin-url-help" placeholder="https://api.openai.com/v1" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
                    <p className="hint" id="admin-url-help">填写服务商提供的 HTTPS 基址，仅使用可信地址。</p>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="admin-key">API Key</label>
                    <div className="admin-pair">
                      <input className="field admin-code" id="admin-key" type={showKey ? "text" : "password"} autoComplete="new-password" autoCapitalize="none" spellCheck={false} aria-describedby="admin-key-help" placeholder={hasKey ? "留空沿用原 Key" : "输入此服务的 API Key"} value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
                      <button className="button-sub" type="button" aria-controls="admin-key" aria-label={showKey ? "隐藏 API Key" : "显示 API Key"} onClick={() => setShowKey((v) => !v)}>{showKey ? "隐藏" : "显示"}</button>
                    </div>
                    <p className="hint" id="admin-key-help">{hasKey ? "已配置密钥。同一地址留空沿用原 Key；更换 API 地址必须重新填写。" : "尚未配置密钥。请填写与上方 API 地址对应的 Key。"}</p>
                  </div>
                </div>
              </section>
              <section className="admin-section" aria-labelledby="admin-models">
                <h2 className="section-heading admin-heading" id="admin-models" tabIndex={-1}><span aria-hidden="true">02</span>模型与配额</h2>
                <div className="admin-fields">
                  <fieldset className="admin-model-set">
                    <legend className="field-label">模型白名单</legend>
                    <p className="hint">勾选创作页可用的模型。可从服务商获取列表，也可手动添加模型 ID。</p>
                    <button type="button" className="button-sub" onClick={fetchModels} disabled={fetchingModels}>{fetchingModels ? "获取中…" : "获取模型列表"}</button>
                    {modelError && <p className="message error" role="alert">{modelError}</p>}
                    <div className="admin-manual-model">
                      <label className="field-label" htmlFor="admin-model-id">手动添加模型 ID</label>
                      <div className="admin-pair">
                        <input className="field admin-code" id="admin-model-id" autoCapitalize="none" spellCheck={false} placeholder="输入完整模型 ID" value={manualModel} onChange={(e) => setManualModel(e.target.value)} />
                        <button className="button-sub" type="button" disabled={!manualModel.trim()} onClick={() => {
                          const id = manualModel.trim();
                          setAvailableModels(prev => [...new Set([...prev, id])]);
                          setAllowedModels(prev => [...new Set([...prev, id])]);
                          if (!defaultModel) setDefaultModel(id);
                          setManualModel("");
                        }}>添加</button>
                      </div>
                    </div>
                    {availableModels.length > 0 && (
                      <div className="admin-model-list">
                        {availableModels.map((m, i) => (
                          <label className="admin-check" key={m} htmlFor={`admin-choice-${i}`}>
                            <input type="checkbox" id={`admin-choice-${i}`} checked={allowedModels.includes(m)} onChange={() => toggleModel(m)} />
                            <span className="admin-code">{m}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </fieldset>
                  {allowedModels.length > 0 && (
                    <div>
                      <label className="field-label" htmlFor="admin-default">默认模型</label>
                      <select className="field admin-code" id="admin-default" value={allowedModels.includes(defaultModel) ? defaultModel : allowedModels[0]} onChange={(e) => setDefaultModel(e.target.value)}>
                        {allowedModels.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>
                  )}
                  <div className="admin-policy">
                    <div>
                      <label className="admin-check" htmlFor="admin-selectable">
                        <input id="admin-selectable" type="checkbox" checked={allowModelSelect} aria-describedby="admin-selectable-help" onChange={(e) => setAllowModelSelect(e.target.checked)} />
                        <span>允许用户自选模型</span>
                      </label>
                      <p className="hint" id="admin-selectable-help">关闭后，统一使用默认模型。</p>
                    </div>
                    <div>
                      <label className="field-label" htmlFor="admin-limit">每日免费次数</label>
                      <div className="admin-quota">
                        <input className="field admin-code" id="admin-limit" type="number" min={1} aria-describedby="admin-limit-help" value={dailyLimit} onChange={(e) => setDailyLimit(e.target.value)} />
                        <span aria-hidden="true">次 / 人</span>
                      </div>
                      <p className="hint" id="admin-limit-help">每位普通用户每日可生成的张数；管理员不限次数。</p>
                    </div>
                  </div>
                  <div className="admin-save">
                    <button className="button" type="button" onClick={handleSave} disabled={saving}>{saving ? "保存中…" : "保存配置"}</button>
                    <p className="hint">服务接入、模型与配额一起保存。</p>
                  </div>
                  {saveError && <p className="message error" role="alert">{saveError}</p>}
                  {saved && <p className="message success" role="status">配置已保存</p>}
                </div>
              </section>
              <section className="admin-section" aria-labelledby="admin-readers">
                <div className="admin-roster-head">
                  <h2 className="section-heading admin-heading" id="admin-readers" tabIndex={-1}><span aria-hidden="true">03</span>读者名册</h2>
                  <button className="button-sub" type="button" aria-label="刷新用户列表" onClick={loadUsers}>刷新</button>
                </div>
                {usersError && <p className="message error" role="alert">{usersError}</p>}
                {!usersError && users.length === 0 && <p className="admin-empty">还没有注册用户。</p>}
                {users.length > 0 && (
                  <table className="admin-roster">
                    <caption className="sr-only">注册用户的邮箱、注册时间、角色及今日生成用量</caption>
                    <colgroup><col /><col className="admin-role-col" /><col className="admin-used-col" /></colgroup>
                    <thead>
                      <tr><th scope="col">注册用户</th><th scope="col">角色</th><th scope="col">今日用量</th></tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u.email}>
                          <th scope="row">
                            <span className="admin-email">{u.email}</span>
                            <span className="hint admin-stamp">注册于 {formatTime(u.createdAt)}</span>
                          </th>
                          <td><span className={u.role === "admin" ? "admin-role-mod" : undefined}>{u.role === "admin" ? "管理员" : "普通用户"}</span></td>
                          <td>{u.role === "admin" ? "不限" : u.todayUsed}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            </div>
          </div>
        )}
      </main>
      <Colophon page="03" />
    </div>
  );
}
