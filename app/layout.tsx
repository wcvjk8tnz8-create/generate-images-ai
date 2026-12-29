import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI 图片生成器",
  description: "填入 API 地址和 Key，选择模型，输入提示词即可生成图片",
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
.model-error { color: #fca5a5; font-size: 12px; margin-bottom: 6px; }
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
