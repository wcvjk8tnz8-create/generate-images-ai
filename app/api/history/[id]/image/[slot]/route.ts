import { getCurrentUser } from '@/lib/auth';
import { getPreview } from '@/lib/history';
import { albumJSON, privateHeaders } from '@/lib/history-http';
import { describeError } from '@/lib/redis';
export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(_req:Request, ctx:{params:Promise<{id:string;slot:string}>}) {
  try {
    const me=await getCurrentUser();
    if(!me)return albumJSON({error:'请先登录'},401);
    const {id,slot}=await ctx.params;
    const preview=await getPreview(me.email,id,slot);
    if(!preview)return albumJSON({error:'未保存此图预览，或记录已不在你的图册'},404);
    const bytes=new Uint8Array(Buffer.from(preview.base64,'base64'));
    return new Response(bytes,{headers:{...privateHeaders,'Content-Type':preview.mime,'Content-Length':String(bytes.byteLength),'Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; sandbox"}});
  } catch(e) {return albumJSON({error:describeError(e)},500);}
}
