# AI 图片生成器

一个基于 Next.js 的 AI 图片生成 Web 应用。

## 功能

- 填入 OpenAI 兼容的 API 地址和 API Key
- 自动获取该服务的模型列表（或手动输入模型名）
- 输入提示词，选择尺寸、数量、Steps
- 点击生成，结果图片直接展示并可下载

## 本地运行

```bash
npm install
npm run dev
```

然后访问 http://localhost:3000

## 部署

推荐部署到 [Vercel](https://vercel.com)：

```bash
npm i -g vercel
vercel
```

或任何支持 Next.js 的平台。

## API 兼容性

适配 OpenAI `/v1/images/generations` 接口格式，支持：
- OpenAI
- Cloudflare AI Gateway
- 各类 OpenAI 兼容中转站
