# AI 图片生成器

基于 Next.js App Router 的多人图片生成站。账号、会话、每日用量和全站 API 配置保存在 Upstash Redis。访客需要登录；浏览器只调用本站接口，生图由服务端请求 OpenAI 兼容服务。

## 部署与首次启用

1. 创建一个**空的、专用的 Upstash Redis 数据库**。在 Vercel 项目 → Settings → Environment Variables（或自托管环境）配置 `UPSTASH_REDIS_REST_URL` 与 `UPSTASH_REDIS_REST_TOKEN`。Token 需要读写权限；不要使用 `NEXT_PUBLIC_` 前缀。建议 Preview 和 Production 使用不同的库。
2. 重新部署 Next.js，保留 Node.js 服务端（不能静态导出）。本地运行时可将 `.env.example` 复制为 `.env.local`，填入同样的变量，然后 `npm install && npm run dev`。
3. **公开链接前，站长先访问 `/login`，用自己的 `@loc.cc` 邮箱注册。** 同一数据库中，第一个成功注册的账号是唯一的初始管理员；注册不发送验证码。这仅限制邮箱字符串的域名，**不能证明邮箱归属**。更换为空数据库会重新触发首号管理员规则。
4. 管理员访问 `/admin`，填写可信的 HTTPS API 基址（例如服务商提供的 `…/v1`）与 API Key，获取/设置模型、选择默认模型并保存。配置一次，所有用户共用。旧版浏览器里的本地配置不会自动上传；升级后请在后台重新填写。不要将密钥写入仓库。

## 日常使用

- 普通账号默认**每天 2 次，每次 1 张**。按北京时间 00:00 换日；开始请求时预留一次，正常失败或上游未返回有效图片时归还。管理员不受每日额度限制。
- 会话最长 30 天；退出会注销当前会话。密码只保存加盐派生值，旧版独立后台口令不再用来登录。
- 生图服务须提供 OpenAI 兼容的 `GET /models` 和 `POST /images/generations`，支持返回 HTTPS 图片 URL 或 `b64_json`。站点不会把生成图片作为相册持久存入 Redis。
