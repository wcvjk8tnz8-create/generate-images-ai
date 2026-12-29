import { getCurrentUser } from '@/lib/auth';
import { getRecord } from '@/lib/history';
import { albumJSON } from '@/lib/history-http';
import { describeError } from '@/lib/redis';
export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(_req:Request, ctx:{params:Promise<{id:string}>}) {
  try {
    const me=await getCurrentUser();
    if(!me) return albumJSON({error:'请先登录'},401);
    const {id}=await ctx.params;
    const record=await getRecord(me.email,id);
    return record?albumJSON({record}):albumJSON({error:'找不到此记录，可能已移出你的图册'},404);
  } catch(e) {return albumJSON({error:describeError(e)},500);}
}
