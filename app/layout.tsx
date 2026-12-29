import type { Metadata } from 'next';
import { pressStyle } from './_ui/press-style';
import { spreadStyle } from './_ui/spread-style';
import { adminStyle } from './_ui/admin-style';
import { historyStyle } from './_ui/history-style';

export const metadata: Metadata = {
  title: '纸上显影 · AI 图像手记',
  description: '写下提示词，让文字在纸上显影。使用 @loc.cc 账号登录创作与下载图像。',
};

// Keep the project's server-rendered stylesheet: no remote fonts, CSS runtime or client flash.
const css = [pressStyle, spreadStyle, adminStyle, historyStyle].join('\n');
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="zh-CN"><head><style dangerouslySetInnerHTML={{__html:css}} /></head><body>{children}</body></html>;
}
