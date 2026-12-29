"use client";

import { useCallback, useEffect, useState } from "react";

import { Masthead, Colophon } from '../_ui/edition';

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

  const reg = tab === "register";
  return <div className="edition"><Masthead section="读者入口"/>
    <main className="entry-spread">
      <section className="cover" aria-labelledby="cover-title">
        <p className="kicker"><span className="red-rule"/> 卷首 &nbsp;/&nbsp; FRONTISPIECE</p>
        <h1 id="cover-title">见字，如晤<span className="end-stop">。</span></h1>
        <p className="cover-line">把一句话停在纸上，等它慢慢显影。</p>
        <figure className="cover-print"><div className="cover-art"><img className="ferry" src="/folio-ferry.svg" width="720" height="410" alt="原创木刻风插图：一叶小舟在山间的渡口等候"/></div><figcaption><span className="plate-no">PL. 01</span><b>江上候渡</b><span>卷首插图</span></figcaption></figure>
      </section>
      <section className="access panel" aria-labelledby="access-title">
        <p className="kicker">01 &nbsp;/&nbsp; READER’S DESK</p><h2 id="access-title">{reg ? "读者登记" : "读者登录"}</h2>
        <p className="access-note">{reg ? "用 @loc.cc 邮箱登记，无需验证码。" : "登录后，翻开你的创作稿笺。"}</p>
        <div className="entry-tabs" role="group" aria-label="读者入口方式"><button type="button" aria-pressed={!reg} onClick={()=>switchTab("login")}>登录</button><button type="button" aria-pressed={reg} onClick={()=>switchTab("register")}>注册</button></div>
        <form className="access-form" onSubmit={e=>{e.preventDefault(); if (!checking) void submit();}}>
          <div><label htmlFor="email" className="field-label">邮箱</label><input id="email" className="field" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} autoComplete="username" placeholder="you@loc.cc" required value={email} onChange={e=>setEmail(e.target.value)}/></div>
          <div><label htmlFor="password" className="field-label">密码</label><input id="password" className="field" type="password" autoComplete={reg ? "new-password" : "current-password"} placeholder={reg ? "至少 6 位" : "输入你的密码"} required value={password} onChange={e=>setPassword(e.target.value)}/></div>
          {reg && <div><label htmlFor="confirm" className="field-label">确认密码</label><input id="confirm" className="field" type="password" autoComplete="new-password" placeholder="再输入一次密码" required value={confirm} onChange={e=>setConfirm(e.target.value)}/></div>}
          {error && <p className="message error" role="alert">{error}</p>}
          <button type="submit" className="button access-submit" disabled={checking || loading}>{checking ? "正在确认登录状态…" : loading ? (reg ? "注册中…" : "登录中…") : (reg ? "注册并进入" : "登录创作台")}<span aria-hidden="true">↗</span></button>
        </form>
      </section>
    </main><Colophon page="01"/></div>;
}
