import { randomUUID } from 'node:crypto';
import { redis } from './redis';
import { makePreview, type HistoryPreview } from './history-media';
import type { HistoryPage, HistoryReceipt, HistoryRecord } from './history-types';

export const HISTORY_LIMIT = 50;
export const HISTORY_PAGE_SIZE = 8;
export const validRecordId = (id: string): boolean => /^\d{13}-[a-f0-9]{32}$/.test(id);

interface SaveInput {
  prompt: string; negativePrompt: string; model: string; size: string; steps: number | null;
  images: {url?: string; b64_json?: string}[];
}
// Keys always come from the verified session email, never from query/body. One cluster slot per user.
function keys(email: string) {
  const tag = `album:v1:{${Buffer.from(email,'utf8').toString('base64url')}}`;
  return [`${tag}:order`, `${tag}:records`, `${tag}:previews`] as const;
}
function sourceLink(raw?: string) {
  if (!raw || raw.length > 8192) return null;
  try { const u=new URL(raw); return u.protocol==='https:' && !u.username && !u.password ? u.href : null; }
  catch { return null; }
}

// Scores are constant: keys are lexically ordered by millisecond and a random tie-breaker.
// The index, record, previews and removal of old entries change in the same Redis operation.
const WRITE = `-- ALBUM_WRITE_V1
local id=ARGV[1]
redis.call('ZADD',KEYS[1],0,id)
redis.call('HSET',KEYS[2],id,ARGV[2])
for n=4,#ARGV do
  if ARGV[n]~='' then redis.call('HSET',KEYS[3],id..':'..(n-4),ARGV[n]) end
end
local extra=redis.call('ZCARD',KEYS[1])-tonumber(ARGV[3])
if extra>0 then
  for _,old in ipairs(redis.call('ZRANGE',KEYS[1],0,extra-1)) do
    redis.call('ZREM',KEYS[1],old)
    redis.call('HDEL',KEYS[2],old)
    redis.call('HDEL',KEYS[3],old..':0',old..':1',old..':2',old..':3')
  end
end
return 1`;

const PAGE = `local ids=redis.call('ZREVRANGEBYLEX',KEYS[1],ARGV[1],'-','LIMIT',0,tonumber(ARGV[2]))
if #ids==0 then return {} end
return redis.call('HMGET',KEYS[2],unpack(ids))`;

/** Best effort: saving an album must never change the outcome or quota of a successful generation. */
export async function saveHistory(email: string, input: SaveInput): Promise<HistoryReceipt> {
  try {
    const createdAt = Date.now();
    const id = `${String(createdAt).padStart(13,'0')}-${randomUUID().replaceAll('-','')}`;
    const originals = input.images.slice(0,4);
    if (!originals.length) return {id:null,status:'failed'};
    const previews: (HistoryPreview | null)[] = [];
    // Bound simultaneous origin downloads/decodes for admin batches.
    for (let i=0; i<originals.length; i+=2) {
      previews.push(...await Promise.all(originals.slice(i,i+2).map(img=>makePreview(img).catch(()=>null))));
    }
    const record: HistoryRecord = {id,createdAt,prompt:input.prompt,negativePrompt:input.negativePrompt,
      model:input.model,size:input.size,steps:input.steps,count:originals.length,
      images:originals.map((img,i)=>({previewUrl:previews[i]?`/api/history/${id}/image/${i}`:null,sourceUrl:sourceLink(img.url)}))};
    const ack = await redis<number>('EVAL',WRITE,3,...keys(email),id,JSON.stringify(record),HISTORY_LIMIT,
      ...previews.map(p=>p?`${p.mime};${p.base64}`:''));
    if (ack !== 1) return {id:null,status:'failed'};
    return {id,status:previews.every(Boolean)?'saved':'partial'};
  } catch { return {id:null,status:'failed'}; }
}

export async function listHistory(email:string,before:string|null): Promise<HistoryPage> {
  const [order,records]=keys(email);
  if(before!==null&&!validRecordId(before)) throw new Error('Invalid cursor');
  const values=await redis<string[]>('EVAL',PAGE,2,order,records,before===null?'+':`(${before}`,HISTORY_PAGE_SIZE+1);
  const entries: HistoryRecord[]=values.slice(0,HISTORY_PAGE_SIZE).map(s=>JSON.parse(s));
  return {records:entries,nextCursor:values.length>HISTORY_PAGE_SIZE?entries[entries.length-1].id:null,limit:HISTORY_LIMIT};
}
export async function getRecord(email:string,id:string):Promise<HistoryRecord|null> {
  if(!validRecordId(id))return null;
  const raw=await redis<string|null>('HGET',keys(email)[1],id);
  return raw?JSON.parse(raw) as HistoryRecord:null;
}
export async function getPreview(email:string,id:string,slot:string):Promise<HistoryPreview|null> {
  if(!validRecordId(id)|| !/^[0-3]$/.test(slot))return null;
  const raw=await redis<string|null>('HGET',keys(email)[2],`${id}:${slot}`);
  if(!raw)return null;
  const sep=raw.indexOf(';'),mime=raw.slice(0,sep);
  if(mime!=='image/jpeg'&&mime!=='image/png'&&mime!=='image/webp')return null;
  return {mime,base64:raw.slice(sep+1)};
}
