import { getCurrentUser } from '@/lib/auth';
import { listHistory, validRecordId } from '@/lib/history';
import { albumJSON } from '@/lib/history-http';
import { describeError } from '@/lib/redis';
export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(req:Request) {
  try {
    const me=await getCurrentUser();
    if(!me) return albumJSON({error:'请先登录'},401);
    const before=new URL(req.url).searchParams.get('before');
    if(before!==null && !validRecordId(before))return albumJSON({error:'无效的图册页码，请从第一页重新打开'},400);
    return albumJSON(await listHistory(me.email,before));
  } catch(e) { return albumJSON({error:describeError(e)},500); }
}
