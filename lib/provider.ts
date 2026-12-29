export function canonicalBase(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim() || raw.length > 2048) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return null;
    return url.href.replace(/\/+$/, '');
  } catch { return null; }
}

// Stored credentials may only be reused with the same HTTPS base as before.
export function connection(base: unknown, key: unknown, saved: {baseUrl: string; apiKey: string}) {
  const baseUrl = canonicalBase(base);
  if (!baseUrl) return {error: '请填写有效的 HTTPS API 基址（不含账号、查询参数或片段）'} as const;
  const fresh = typeof key === 'string' ? key.trim() : '';
  const apiKey = fresh || (baseUrl === canonicalBase(saved.baseUrl) ? saved.apiKey : '');
  if (!apiKey || apiKey.length > 8192) return {error: '请填写该服务的 API Key；更换地址后需要重新输入'} as const;
  return {baseUrl, apiKey} as const;
}
