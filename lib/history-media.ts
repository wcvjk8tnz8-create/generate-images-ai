import { release } from 'node:os';
import { crc32, inflateSync } from 'node:zlib';
import { fetchPreviewImage, MAX_INPUT_BYTES } from './history-fetch';

export type HistoryPreview = { mime: 'image/png' | 'image/jpeg' | 'image/webp'; base64: string };
export const MAX_PREVIEW_BYTES = 64 * 1024;
const EDGE = 640, MAX_PIXELS = 12_000_000, MAX_EDGE = 8192;
type Raster = { mime: HistoryPreview['mime']; w: number; h: number };
const bounded = (w: number, h: number) => w > 0 && h > 0 && Math.max(w, h) <= MAX_EDGE && w * h <= MAX_PIXELS;
const small = (b: Buffer, w: number, h: number) => b.length <= MAX_PREVIEW_BYTES && Math.max(w, h) <= EDGE;
const pngMagic = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const bitsByType: Record<number, number[]> = {0:[1,2,4,8,16], 2:[8,16], 3:[1,2,4,8], 4:[8,16], 6:[8,16]};

// A small PNG is verified without loading native codecs, including its chunk
// CRCs and the exact bounded number of filtered raster bytes (also Adam7).
function png(b: Buffer): Raster | null {
  if (b.length < 45 || b.readUInt32BE(8) !== 13 || b.toString('latin1',12,16) !== 'IHDR') return null;
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20), depth = b[24], color = b[25];
  if (!bounded(w,h) || !bitsByType[color]?.includes(depth) || b[26] || b[27] || b[28] > 1) return null;
  const verify = small(b,w,h), parts: Buffer[] = [];
  let hadData = false, endedData = false, palette = false, chunks = 0;
  for (let i = 8; i + 12 <= b.length && ++chunks <= 4096;) {
    const n = b.readUInt32BE(i), tag = b.toString('latin1',i+4,i+8), end = i + 12 + n;
    if (end > b.length || !/^[a-zA-Z]{4}$/.test(tag) || (verify && crc32(b.subarray(i+4,end-4)) !== b.readUInt32BE(end-4))) return null;
    if (tag === 'IDAT') {
      if (endedData || (color === 3 && !palette)) return null;
      hadData = true;
      if (verify) parts.push(b.subarray(i+8,end-4));
    } else {
      if (hadData) endedData = true;
      if (tag === 'IHDR') { if (i !== 8) return null; }
      else if (tag === 'PLTE') {
        if (palette || hadData || !n || n % 3 || n > 768 || color === 0 || color === 4 || (color === 3 && n > 3 * 2 ** depth)) return null;
        palette = true;
      } else if (tag === 'IEND') {
        if (n || end !== b.length || !hadData) return null;
        if (verify) {
          const bits = depth * [1,0,3,1,2,0,4][color];
          const passes = b[28] ? [[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]] : [[0,0,1,1]];
          const rows = passes.map(([x,y,dx,dy]) => [Math.max(0, Math.ceil((w-x)/dx)), Math.max(0, Math.ceil((h-y)/dy))])
            .filter(([width,height]) => width && height).map(([width,height]) => [1 + Math.ceil(width*bits/8), height]);
          const expected = rows.reduce((sum,[stride,height]) => sum + stride*height, 0);
          let pixels: Buffer;
          try { pixels = inflateSync(Buffer.concat(parts), {maxOutputLength:expected}); } catch { return null; }
          if (pixels.length !== expected) return null;
          let at = 0;
          for (const [stride,height] of rows) for (let row=0; row<height; row++, at+=stride) if (pixels[at] > 4) return null;
        }
        return {mime:'image/png',w,h};
      } else if (tag === 'acTL' || tag === 'fcTL' || tag === 'fdAT' || /^[A-Z]/.test(tag)) return null;
    }
    i = end;
  }
  return null;
}

// Baseline/extended sequential/progressive Huffman JPEG. Walk segment lengths,
// SOF/SOS and entropy boundaries; do not pass through truncated/multi-frame files.
function jpeg(b: Buffer): Raster | null {
  let i = 2, w = 0, h = 0, scanned = false, qt = false, ht = false;
  const ids = new Set<number>();
  for (let count=0; i+1<b.length && ++count<=4096;) {
    if (b[i++] !== 255) return null;
    while (b[i] === 255) i++;
    const m = b[i++];
    if (m === 0xd9) return scanned && i === b.length ? {mime:'image/jpeg',w,h} : null;
    if (i+2>b.length) return null;
    const n = b.readUInt16BE(i), p = i+2, end = i+n;
    if (n < 2 || end > b.length) return null;
    if (m === 0xc0 || m === 0xc1 || m === 0xc2) {
      if (w || n < 11 || b[p] !== 8) return null;
      h = b.readUInt16BE(p+1); w = b.readUInt16BE(p+3);
      const comps = b[p+5];
      if (!bounded(w,h) || ![1,3,4].includes(comps) || n !== 8+3*comps) return null;
      for (let j=p+6; j<end; j+=3) {
        const x = b[j+1]>>4, y = b[j+1]&15;
        if (ids.has(b[j]) || !x || x>4 || !y || y>4 || b[j+2]>3) return null;
        ids.add(b[j]);
      }
    } else if (m === 0xdb) {
      if (p === end) return null;
      for (let j=p; j<end;) {
        const spec=b[j++]; if ((spec>>4)>1 || (spec&15)>3) return null;
        j += 64 * (1+(spec>>4)); if (j>end) return null;
      }
      qt=true;
    } else if (m === 0xc4) {
      if (p === end) return null;
      for (let j=p; j<end;) {
        const spec=b[j++]; if ((spec>>4)>1 || (spec&15)>3 || j+16>end) return null;
        let symbols=0, slots=1;
        for (let k=0; k<16; k++) { const c=b[j++]; slots=slots*2-c; if (slots<0) return null; symbols+=c; }
        if (!symbols || symbols>256 || (j+=symbols)>end) return null;
      }
      ht=true;
    } else if (m === 0xda) {
      const comps=b[p];
      if (!w || !ht || !qt || !comps || comps>ids.size || n!==6+2*comps) return null;
      for (let j=p+1; j<p+1+2*comps; j+=2) if (!ids.has(b[j]) || b[j+1]>>4>3 || (b[j+1]&15)>3) return null;
      scanned=true;
      let cursor=end;
      while (cursor < b.length) {
        const pos=b.indexOf(255,cursor);
        if (pos<0) return null;
        let next=pos+1; while (b[next]===255) next++;
        if (!b[next] || (b[next]>=0xd0 && b[next]<=0xd7)) { cursor=next+1; continue; }
        if (pos===end) return null;
        cursor=pos; break;
      }
      i=cursor; continue;
    } else if (m===0xdd ? n!==4 : !(m===0xfe || (m>=0xe0 && m<=0xef))) return null;
    i=end;
  }
  return null;
}

// Allow only one still VP8 or VP8L frame; VP8X canvas must match that frame.
function webp(b: Buffer): Raster | null {
  if (b.length<26 || b.readUInt32LE(4)!==b.length-8 || b.toString('latin1',8,12)!=='WEBP') return null;
  let w=0, h=0, cw=0, ch=0, i=12, seenAlpha=false;
  for (let count=0; i+8<=b.length && ++count<=128;) {
    const tag=b.toString('latin1',i,i+4), n=b.readUInt32LE(i+4), p=i+8, end=p+n+(n&1);
    if (end>b.length || ((n&1) && b[end-1]!==0)) return null;
    if (tag==='VP8X') {
      if (i!==12 || n!==10 || (b[p]&0xc3) || b.readUIntLE(p+1,3)) return null;
      cw=b.readUIntLE(p+4,3)+1; ch=b.readUIntLE(p+7,3)+1;
      if (!bounded(cw,ch)) return null;
    } else if (tag==='VP8 ' || tag==='VP8L') {
      if (w) return null;
      if (tag==='VP8 ') {
        if (n<=10 || (b[p]&1) || !(b[p]&16) || ((b[p]>>1)&7)>3 || b.readUIntBE(p+3,3)!==0x9d012a) return null;
        const part=b.readUIntLE(p,3)>>>5; if (!part || part+10>=n) return null;
        w=b.readUInt16LE(p+6)&16383; h=b.readUInt16LE(p+8)&16383;
      } else {
        if (seenAlpha || n<=5 || b[p]!==0x2f || b[p+4]>>5) return null;
        const bits=b.readUInt32LE(p+1); w=(bits&16383)+1; h=((bits>>>14)&16383)+1;
      }
      if (!bounded(w,h) || (cw && (cw!==w || ch!==h))) return null;
    } else if (tag==='ALPH') {
      if (!cw || seenAlpha || w || n<2 || (b[p]&0xc0) || (b[p]&3)>1 || ((b[p]>>4)&3)>1) return null;
      seenAlpha=true;
    } else if (!cw || !['ICCP','EXIF','XMP '].includes(tag)) return null;
    i=end;
  }
  return w && i===b.length ? {mime:'image/webp',w,h} : null;
}

export function inspectRaster(b: Buffer): Raster | null {
  if (b.length < 12 || b.length > MAX_INPUT_BYTES) return null;
  if (b.subarray(0,8).equals(pngMagic)) return png(b);
  if (b.readUInt16BE(0)===0xffd8) return jpeg(b);
  if (b.toString('latin1',0,4)==='RIFF') return webp(b);
  return null;
}

function decodeBase64(s: string): Buffer | null {
  // Node's base64 decoder accepts arbitrary junk. Check alphabet, padding and
  // decoded size before allocating. Also allow standard unpadded base64.
  if (!s.length || s.length>4*Math.ceil(MAX_INPUT_BYTES/3) || /[^A-Za-z0-9+/=]/.test(s)) return null;
  const pad=s.endsWith('==')?2:s.endsWith('=')?1:0, n=s.length-pad, rem=n%4;
  if (!n || rem===1 || (pad && s.length%4!==0) || s.indexOf('=')!==(pad?n:-1) || Math.floor(n*3/4)>MAX_INPUT_BYTES) return null;
  if (rem && ('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.indexOf(s[n-1]) & (rem===2?15:3))) return null;
  return Buffer.from(s,'base64');
}

let inFlight=0;
export async function makePreview(image:{url?:string;b64_json?:string}):Promise<HistoryPreview|null> {
  if (inFlight>=4) return null; // Best effort: never grow an unbounded native queue.
  inFlight++;
  try {
    const b=typeof image?.b64_json==='string' ? decodeBase64(image.b64_json)
      : typeof image?.url==='string' ? await fetchPreviewImage(image.url) : null;
    if (!b) return null;
    const info=inspectRaster(b);
    if (!info) return null;
    if (small(b,info.w,info.h)) return {mime:info.mime,base64:b.toString('base64')};
    // On iSH, dlopen may terminate the process instead of throwing an Error.
    if (release().toLowerCase().includes('-ish')) return null;
    const sharp=(await import('sharp')).default;
    // Decode only once. Re-encode from a bounded <=640x640 raster; no metadata
    // is carried into the WebP. Give every native operation a finite budget.
    const deadline=Date.now()+6000;
    const {data,info:raw}=await sharp(b,{limitInputPixels:MAX_PIXELS,failOn:'warning',ignoreIcc:true,autoOrient:true})
      .resize({width:EDGE,height:EDGE,fit:'inside',withoutEnlargement:true})
      .toColourspace('srgb').raw().timeout({seconds:3}).toBuffer({resolveWithObject:true});
    for (const [edge,quality] of [[EDGE,76],[448,60],[288,48],[160,40]]) {
      const seconds=Math.min(3,Math.floor((deadline-Date.now())/1000));
      if (seconds<1) break;
      const out=await sharp(data,{raw:{width:raw.width,height:raw.height,channels:raw.channels}})
        .resize({width:edge,height:edge,fit:'inside',withoutEnlargement:true})
        .webp({quality,alphaQuality:75,effort:1}).timeout({seconds}).toBuffer();
      if (out.length<=MAX_PREVIEW_BYTES) return {mime:'image/webp',base64:out.toString('base64')};
    }
    return null;
  } catch { return null; }
  finally { inFlight--; }
}
