"use client";

import { useCallback, useEffect, useState } from "react";

type Tab = "login" | "register";

export default function LoginPage() {
  const [tab, setTab] = useState<Tab>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  // 已登录直接回首页
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.ok) {
          if (alive) window.location.href = "/";
          return;
        }
      } catch {
        // 忽略：留在登录页
      }
      if (alive) setChecking(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const submit = useCallback(async () => {
    if (loading) return;
    setError("");

    const mail = email.trim().toLowerCase();

    if (!mail) {
      setError("请输入邮箱");
      return;
    }
    if (tab === "register") {
      if (!mail.endsWith("@loc.cc")) {
        setError("仅支持 @loc.cc 邮箱注册");
        return;
      }
      if (password.length < 6) {
        setError("密码至少 6 位");
        return;
      }
      if (password !== confirm) {
        setError("两次输入的密码不一致");
        return;
      }
    } else {
      if (!password) {
        setError("请输入密码");
        return;
      }
    }

    setLoading(true);
    try {
      const url = tab === "register" ? "/api/auth/register" : "/api/auth/login";
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: mail, password }),
      });

      const data: { error?: string } = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || `请求失败（HTTP ${res.status}）`);
        return;
      }

      window.location.href = "/";
    } catch (e) {
      setError(`网络请求失败：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoading(false);
    }
  }, [loading, email, password, confirm, tab]);

  const switchTab = (next: Tab) => {
    setTab(next);
    setError("");
    setConfirm("");
  };

  if (checking) {
    return (
      <div className="center-screen">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="center-screen">
      <div style={{ width: "100%", maxWidth: "400px" }}>
        <h1 className="title">AI 图片生成器</h1>

        <div className="glass-card">
          <div className="tabs">
            <button
              type="button"
              className={"tab" + (tab === "login" ? " active" : "")}
              onClick={() => switchTab("login")}
            >
              登录
            </button>
            <button
              type="button"
              className={"tab" + (tab === "register" ? " active" : "")}
              onClick={() => switchTab("register")}
            >
              注册
            </button>
          </div>

          <div className="form-row">
            <div>
              <label className="label">邮箱</label>
              <input
                className="field"
                type="email"
                autoComplete="username"
                placeholder="you@loc.cc"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submit();
                }}
              />
            </div>

            <div>
              <label className="label">密码</label>
              <input
                className="field"
                type="password"
                autoComplete={
                  tab === "register" ? "new-password" : "current-password"
                }
                placeholder="至少 6 位"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submit();
                }}
              />
            </div>

            {tab === "register" && (
              <div>
                <label className="label">确认密码</label>
                <input
                  className="field"
                  type="password"
                  autoComplete="new-password"
                  placeholder="再输入一次密码"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") submit();
                  }}
                />
              </div>
            )}

            {error && <div className="error-box">{error}</div>}

            <button className="btn-primary" onClick={submit} disabled={loading}>
              {loading
                ? tab === "register"
                  ? "注册中…"
                  : "登录中…"
                : tab === "register"
                  ? "注册并登录"
                  : "登录"}
            </button>

            {tab === "register" && (
              <p className="hint">仅限 @loc.cc 邮箱注册 · 注册即登录，无需邮箱验证码</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
