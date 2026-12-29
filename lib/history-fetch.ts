import { Resolver } from 'node:dns/promises';
import { request } from 'node:https';
import { isIPv4, isIP } from 'node:net';

export const MAX_INPUT_BYTES = 8 * 1024 * 1024;
const NETWORK_MS = 5000;

// IPv4-only by design. Reject special-use, multicast, private, documentation,
// transition, benchmarking and reserved space (conservatively overblocking).
export function publicV4(ip: string): boolean {
  if (!isIPv4(ip)) return false;
  const [a, b, c] = ip.split('.').map(Number);
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 ||
      (b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99) ||
      (b === 31 && c === 196) || (b === 52 && c === 193) || (b === 175 && c === 48))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113) || ip === '168.63.129.16'); // Azure platform VIP
}

export function previewURL(raw: string): URL | null {
  if (typeof raw !== 'string' || raw.length > 8192 || !/^https:\/\//i.test(raw) ||
      /[\\#]/.test(raw) || Array.from(raw).some(c => c.charCodeAt(0) <= 32 || c.charCodeAt(0) === 127) ||
      raw.slice(8).split(/[/?]/, 1)[0].includes('@')) return null;
  try {
    const url = new URL(raw), h = url.hostname;
    if (url.protocol !== 'https:' || url.port || url.username || url.password || isIP(h) ||
        h.length > 253 || !h.includes('.') || h.split('.').some(s => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(s)) ||
        /\.(?:localhost|local|internal|invalid|test|example|onion)$/.test(h)) return null;
    return url;
  } catch { return null; }
}

// No fetch/global agent/proxy, cookies or provider credentials. Set the TCP
// destination to the vetted literal, preserving only the original Host & TLS
// SNI/certificate identity. There is no second DNS lookup or redirect follow.
export async function fetchPreviewImage(raw: string): Promise<Buffer | null> {
  const url = previewURL(raw);
  if (!url) return null;
  const resolver = new Resolver({ timeout: 1500, tries: 1 });
  const controller = new AbortController();
  const timer = setTimeout(() => { controller.abort(); resolver.cancel(); }, NETWORK_MS);
  try {
    const records = await resolver.resolve4(url.hostname + '.');
    if (controller.signal.aborted || !records.length || !records.every(publicV4)) return null;
    return await new Promise<Buffer | null>(resolve => {
      const req = request({method: 'GET', hostname: records[0], family: 4, port: 443,
        servername: url.hostname, rejectUnauthorized: true, agent: false, signal: controller.signal,
        path: url.pathname + url.search, maxHeaderSize: 8192,
        headers: {Host: url.hostname, Accept: 'image/png, image/jpeg, image/webp', 'Accept-Encoding': 'identity'}}, res => {
        const len = res.headers['content-length'], enc = res.headers['content-encoding'];
        const stop = () => { resolve(null); res.destroy(); req.destroy(); };
        res.on('error', stop);
        res.on('close', () => { if (!res.complete) stop(); });
        if (res.statusCode !== 200 || (enc && enc.toLowerCase() !== 'identity') ||
            (len !== undefined && (!/^\d+$/.test(len) || Number(len) > MAX_INPUT_BYTES))) return stop();
        let total = 0;
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total > MAX_INPUT_BYTES || chunks.length >= 8192) return stop();
          chunks.push(chunk);
        });
        res.on('end', () => resolve(res.complete && total > 0 && (len === undefined || Number(len) === total)
          ? Buffer.concat(chunks, total) : null));
      });
      req.on('error', () => resolve(null));
      req.on('upgrade', (_res, socket) => { socket.destroy(); resolve(null); });
      req.end();
    });
  } catch { return null; }
  finally { clearTimeout(timer); }
}
