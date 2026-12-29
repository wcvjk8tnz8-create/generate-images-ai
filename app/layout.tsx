import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI 图片生成器",
  description: "填入 API 地址和 Key，选择模型，输入提示词即可生成图片",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
