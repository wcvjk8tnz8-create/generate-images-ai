import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI 图片生成器",
  description: "使用 @loc.cc 账号登录，选择模型并用提示词生成图片。",
};

const css = `
*, *::before, *::after { box-sizing: border-box; }
body {
  min-height: 100vh;
  background: linear-gradient(135deg, #7c3aed 0%, #c026d3 40%, #ef4444 100%);
  font-family: system-ui, 'PingFang SC', sans-serif;
  margin: 0; padding: 0;
}
.glass-card {
  background: rgba(255,255,255,0.12);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 1px solid rgba(255,255,255,0.22);
  border-radius: 24px;
  padding: 32px 28px;
}
.field {
  display: block; width: 100%; box-sizing: border-box;
  background: rgba(255,255,255,0.15);
  border: 1.5px solid rgba(255,255,255,0.28);
  border-radius: 12px; padding: 12px 16px;
  color: #fff; font-size: 15px; outline: none;
  transition: border-color 0.2s;
}
.field::placeholder { color: rgba(255,255,255,0.5); }
.field:focus { border-color: rgba(255,255,255,0.65); }
.field option { background: #6d28d9; color: #fff; }
.label {
  display: block; font-size: 13px; font-weight: 600;
  color: rgba(255,255,255,0.88); margin-bottom: 6px;
}
.btn-primary {
  width: 100%; background: #2563eb; color: #fff;
  font-weight: 700; font-size: 16px; padding: 14px;
  border-radius: 14px; border: none; cursor: pointer;
  transition: background 0.2s;
}
.btn-primary:hover { background: #1d4ed8; }
.btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-sm {
  font-size: 12px; font-weight: 600;
  background: rgba(255,255,255,0.2); color: #fff;
  border: none; border-radius: 8px; padding: 6px 12px;
  cursor: pointer; transition: background 0.2s;
}
.btn-sm:hover { background: rgba(255,255,255,0.3); }
.btn-sm:disabled { opacity: 0.45; cursor: not-allowed; }
.error-box {
  background: rgba(239,68,68,0.3);
  border: 1px solid rgba(252,165,165,0.5);
  border-radius: 12px; padding: 12px 16px;
  color: #fecaca; font-size: 13px; word-break: break-all;
  white-space: pre-line;
}
@keyframes spin { to { transform: rotate(360deg); } }
.spinner {
  width: 36px; height: 36px;
  border: 3px solid rgba(255,255,255,0.3);
  border-top-color: #fff; border-radius: 50%;
  animation: spin 0.8s linear infinite; margin: 0 auto;
}
.gen-img {
  width: 100%; border-radius: 14px;
  border: 2px solid rgba(255,255,255,0.25);
  object-fit: contain; max-height: 70vh;
}
.title {
  font-size: 28px; font-weight: 900; color: #fff;
  text-align: center; letter-spacing: -0.5px;
  text-shadow: 0 2px 16px rgba(0,0,0,0.25); margin-bottom: 28px;
}
.form-row { display: flex; flex-direction: column; gap: 20px; }
.form-row-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
.model-header { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.model-header .label { flex: 1; margin-bottom: 0; }
.model-error { color: #fca5a5; font-size: 12px; margin-bottom: 6px; white-space: pre-line; }
.download-link {
  display: block; text-align: center; margin-top: 10px;
  font-size: 13px; color: rgba(255,255,255,0.75);
  text-decoration: underline; cursor: pointer;
}
.download-link:hover { color: #fff; }
.loading-card {
  background: rgba(255,255,255,0.12);
  backdrop-filter: blur(24px); -webkit-backdrop-filter: blur(24px);
  border: 1px solid rgba(255,255,255,0.22); border-radius: 24px;
  padding: 32px 28px; margin-top: 24px;
  display: flex; flex-direction: column; align-items: center; gap: 12px;
}
.loading-text { color: rgba(255,255,255,0.8); font-size: 14px; }
.results-list { margin-top: 24px; display: flex; flex-direction: column; gap: 16px; }
.result-card {
  background: rgba(255,255,255,0.12);
  backdrop-filter: blur(24px); -webkit-backdrop-filter: blur(24px);
  border: 1px solid rgba(255,255,255,0.22); border-radius: 24px; padding: 12px;
}
.admin-topbar {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 24px;
}
.admin-title { font-size: 22px; font-weight: 800; color: #fff; }
.section-title {
  font-size: 13px; font-weight: 700;
  color: rgba(255,255,255,0.6); text-transform: uppercase;
  letter-spacing: 0.08em; margin-bottom: 16px; margin-top: 8px;
}
.toggle-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 4px 0;
}
.toggle-label { font-size: 14px; color: rgba(255,255,255,0.88); }
.toggle {
  position: relative; width: 44px; height: 24px;
  background: rgba(255,255,255,0.2); border-radius: 12px;
  cursor: pointer; transition: background 0.2s; border: none; padding: 0;
}
.toggle.on { background: #2563eb; }
.toggle::after {
  content: ''; position: absolute; top: 3px; left: 3px;
  width: 18px; height: 18px; background: #fff; border-radius: 50%;
  transition: transform 0.2s;
}
.toggle.on::after { transform: translateX(20px); }
.success-bar {
  background: rgba(34,197,94,0.3); border: 1px solid rgba(134,239,172,0.5);
  border-radius: 12px; padding: 10px 16px;
  color: #bbf7d0; font-size: 13px; text-align: center;
}
.model-check-list {
  display: flex; flex-direction: column; gap: 8px; max-height: 200px;
  overflow-y: auto; padding: 4px 0;
}
.model-check-item {
  display: flex; align-items: center; gap: 10px;
  color: rgba(255,255,255,0.88); font-size: 14px; cursor: pointer;
}
.pw-input-wrap { position: relative; }
.pw-toggle {
  position: absolute; right: 12px; top: 50%; transform: translateY(-50%);
  background: none; border: none; color: rgba(255,255,255,0.6);
  cursor: pointer; font-size: 13px;
}
.admin-gear {
  position: fixed; bottom: 20px; right: 20px;
  color: rgba(255,255,255,0.35); font-size: 20px;
  text-decoration: none; transition: color 0.2s; line-height: 1;
}
.admin-gear:hover { color: rgba(255,255,255,0.7); }
.divider { border: none; border-top: 1px solid rgba(255,255,255,0.12); margin: 8px 0; }

/* ---- 登录 / 顶栏 / 徽章 / 用户表（登录系统新增） ---- */
.center-screen {
  min-height: 100vh; display: flex;
  align-items: center; justify-content: center; padding: 24px;
}
.app-shell { min-height: 100vh; padding: 20px 16px 72px; }
.topbar {
  display: flex; align-items: center; justify-content: space-between;
  gap: 12px; width: 100%; max-width: 720px; margin: 0 auto 24px;
  flex-wrap: wrap;
}
.topbar-spacer { width: 48px; }
.brand {
  font-size: 18px; font-weight: 800; color: #fff;
  letter-spacing: -0.2px; text-shadow: 0 2px 12px rgba(0,0,0,0.2);
}
.topbar-right { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.topbar-link {
  font-size: 13px; font-weight: 600; color: rgba(255,255,255,0.85);
  text-decoration: none;
}
.topbar-link:hover { color: #fff; text-decoration: underline; }
.user-email {
  font-size: 12px; color: rgba(255,255,255,0.78);
  max-width: 170px; overflow: hidden; text-overflow: ellipsis;
  white-space: nowrap;
}
.badge {
  font-size: 12px; font-weight: 700; padding: 4px 10px;
  border-radius: 999px; white-space: nowrap;
}
.badge-admin {
  background: rgba(250,204,21,0.22);
  border: 1px solid rgba(253,224,71,0.6);
  color: #fde68a;
}
.badge-user {
  background: rgba(255,255,255,0.18);
  border: 1px solid rgba(255,255,255,0.3);
  color: rgba(255,255,255,0.92);
}
.page-body { display: flex; justify-content: center; }
.tabs { display: flex; gap: 8px; margin-bottom: 20px; }
.tab {
  flex: 1; padding: 10px 12px; border-radius: 12px; cursor: pointer;
  background: rgba(255,255,255,0.12);
  border: 1px solid rgba(255,255,255,0.22);
  color: rgba(255,255,255,0.75); font-size: 14px; font-weight: 700;
  transition: background 0.2s, color 0.2s;
}
.tab:hover { background: rgba(255,255,255,0.2); }
.tab.active { background: #fff; color: #6d28d9; border-color: #fff; }
.hint {
  font-size: 12px; color: rgba(255,255,255,0.65);
  text-align: center; line-height: 1.6; margin: 0;
}
.pw-hint {
  font-size: 12px; color: rgba(255,255,255,0.55);
  margin: 4px 0 0; line-height: 1.5;
}
.notice-bar {
  background: rgba(250,204,21,0.22);
  border: 1px solid rgba(253,224,71,0.5);
  border-radius: 12px; padding: 10px 16px;
  color: #fef3c7; font-size: 13px; text-align: center;
}
.empty-text { font-size: 13px; color: rgba(255,255,255,0.6); margin: 0; }
.user-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.user-table th {
  text-align: left; font-size: 11px; text-transform: uppercase;
  letter-spacing: 0.06em; color: rgba(255,255,255,0.55);
  padding: 6px 8px; border-bottom: 1px solid rgba(255,255,255,0.15);
  font-weight: 700;
}
.user-table td {
  padding: 8px; color: rgba(255,255,255,0.88);
  border-bottom: 1px solid rgba(255,255,255,0.08);
  word-break: break-all; vertical-align: top;
}
.user-table tr:last-child td { border-bottom: none; }
.role-chip {
  font-size: 11px; font-weight: 700; padding: 2px 8px;
  border-radius: 999px; white-space: nowrap;
}
.role-admin {
  background: rgba(250,204,21,0.22); color: #fde68a;
  border: 1px solid rgba(253,224,71,0.5);
}
.role-user {
  background: rgba(255,255,255,0.16); color: rgba(255,255,255,0.85);
  border: 1px solid rgba(255,255,255,0.25);
}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <head>
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
