// Run with Node >=22.15 and valkey-server/valkey-cli. No cloud credentials or paid API calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm, access} from 'node:fs/promises';
import {existsSync, readFileSync} from 'node:fs';
import ts from 'typescript';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {execFile, spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {AsyncLocalStorage} from 'node:async_hooks';
import {randomUUID} from 'node:crypto';
import {registerHooks} from 'node:module';
import {Resolver} from 'node:dns/promises';

const exec = promisify(execFile);
const root = new URL('../', import.meta.url);
const jars = new AsyncLocalStorage();
const shim = (s) => 'data:text/javascript,' + encodeURIComponent(s);
globalThis.__igenTestJar = () => jars.getStore();
registerHooks({resolve(spec, ctx, next) {
  const result = url => ({url, shortCircuit: true});
  if (spec === 'next/headers') return result(shim('export const cookies = async () => globalThis.__igenTestJar();'));
  if (spec === 'next/server') return result(shim('export const NextResponse=Response, NextRequest=Request;'));
  if (spec.startsWith('@/')) return result(new URL(spec.slice(2) + '.ts', root).href);
  if (spec.startsWith('.') && ctx.parentURL?.endsWith('.ts') && !spec.endsWith('.ts')) {
    const target = new URL(spec + '.ts', ctx.parentURL); if (existsSync(fileURLToPath(target))) return result(target.href);
  }
  return next(spec,ctx);
}, load(url,ctx,next) {
  if(url.startsWith(root.href) && url.endsWith('.ts')) {
    const source=ts.transpileModule(readFileSync(fileURLToPath(url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
    return {format:'module',shortCircuit:true,source};
  }
  return next(url,ctx);
}});
const makeJar = () => {const bag = new Map(); return {get: key => bag.get(key), set: (key,value,options) => bag.set(key,{value,...options})};};
// Hand-made 1×1 RGB PNGs (red and blue); no external asset, network or image model.
const pngs = [
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO466IEAANFAUTrykILAAAAAElFTkSuQmCC',
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNQcrkLAAHPAUSIz+IeAAAAAElFTkSuQmCC',
];
const offlineSource = 'https://origin.test.invalid/missing.png';
const albumId = /^\d{13}-[a-f0-9]{32}$/;
const invoke = async (jar, route, method='GET', body, {params={}, query={}}={}) => {
  const { [method]: handler } = await import(new URL(`app/api/${route}/route.ts`, root));
  const path = route.replace(/\[(\w+)\]/g, (_, key) => encodeURIComponent(params[key]));
  const url = new URL(`/api/${path}`, 'https://app.test.invalid');
  url.search = new URLSearchParams(query).toString();
  const req = new Request(url, {method, ...(body === undefined ? {} : {body:JSON.stringify(body),headers:{'content-type':'application/json'}})});
  const response = await jars.run(jar, () => handler(req, {params:Promise.resolve(params)}));
  const {status,headers} = response;
  if (route === 'history' || route.startsWith('history/')) {
    assert.match(headers.get('cache-control') ?? '', /(?:^|,)\s*no-store\s*(?:,|$)/i, `${method} ${path} (${status}): no-store`);
  }
  const data = headers.get('content-type')?.includes('application/json') ? await response.json() : Buffer.from(await response.arrayBuffer());
  return {status,headers,data};
};
const list = (jar, query={}) => invoke(jar,'history','GET',undefined,{query});
const detail = (jar, id, query={}) => invoke(jar,'history/[id]','GET',undefined,{params:{id},query});
const preview = (jar, id, slot=0, query={}) => invoke(jar,'history/[id]/image/[slot]','GET',undefined,{params:{id,slot:String(slot)},query});
const page = async (jar, query={}) => {
  const {status,data}=await list(jar,query);
  assert.equal(status,200); assert.equal(data.limit,50); assert.ok(Array.isArray(data.records));
  return data;
};
function checkPreview({status,headers,data}) {
  assert.equal(status,200); assert.ok(Buffer.isBuffer(data) && data.length > 12, 'non-empty binary thumbnail');
  assert.ok(data.length <= 64*1024, 'thumbnail payload is bounded to 64 KiB');
  const mime=headers.get('content-type')?.split(';')[0].toLowerCase();
  if(mime==='image/png') assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  else if(mime==='image/jpeg') assert.equal(data.subarray(0,3).toString('hex'),'ffd8ff');
  else if(mime==='image/webp') {
    assert.equal(data.toString('ascii',0,4),'RIFF'); assert.equal(data.toString('ascii',8,12),'WEBP');
  } else assert.fail(`unexpected thumbnail MIME: ${mime}`);
  return data;
}

test('accounts, quota and private image album (isolated Valkey)', {timeout:180_000}, async t => {
  const dir = await mkdtemp(join(tmpdir(),'img-account-test-')), socket = join(dir,'db.sock');
  const proc = spawn('valkey-server',['--port','0','--save','','--appendonly','no','--dir',dir,'--unixsocket',socket,'--unixsocketperm','700','--ignore-warnings','ARM64-COW-BUG'],{stdio:'ignore'});
  let launchError; proc.on('error', e => { launchError=e; });
  const stopped = new Promise(resolve => proc.once('close',resolve));
  t.after(async () => {proc.kill(); await stopped; await rm(dir,{recursive:true,force:true});});
  for (let i=0;i<150 && !existsSync(socket);i++) {if(launchError) throw launchError; await wait(30);}
  await access(socket);
  const cmd = async (args) => {const {stdout} = await exec('valkey-cli',['--json','-s',socket,...args.map(String)]); return JSON.parse(stdout);};
  // Stub only the REST transport and request cookies. The actual auth, routes and Redis Lua run unchanged.
  process.env.UPSTASH_REDIS_REST_URL='https://storage.test.invalid';
  process.env.UPSTASH_REDIS_REST_TOKEN=randomUUID();
  const provider='https://generator.test.invalid/v1', providerKey=randomUUID();
  let generations=0, failNext=false, failAlbumOnce=false, injected=0, quotaEvals=0;
  const transportCommand = async c => {
    if(String(c[0]).toUpperCase()==='EVAL') {
      if(failAlbumOnce && String(c[1]).includes('ALBUM_WRITE_V1')) {
        failAlbumOnce=false; injected++;
        return {error:'ERR injected archive write failure'}; // Upstash command error, before any Redis mutation.
      }
      if(c.slice(3,3+Number(c[2])).some(key=>String(key).startsWith('quota:'))) quotaEvals++;
    }
    return {result:await cmd(c)};
  };
  const unexpectedRequests=[];
  // An unavailable URL is one fixture below. Block DNS as well as global fetch;
  // some preview transports intentionally use their own HTTPS client.
  t.mock.method(Resolver.prototype,'resolve4',async()=>{throw new Error('Offline fixture: DNS disabled');});
  t.mock.method(globalThis,'fetch',async (url, init) => {
    url=String(url);
    if(url===process.env.UPSTASH_REDIS_REST_URL || url===process.env.UPSTASH_REDIS_REST_URL+'/pipeline') {
      const body=JSON.parse(init.body);
      if(!url.endsWith('/pipeline')) return Response.json(await transportCommand(body));
      const results=[]; // Like a real pipeline, preserve execution and response order.
      for(const c of body) results.push(await transportCommand(c));
      return Response.json(results);
    }
    if(url===provider+'/images/generations') {
      assert.equal(init.headers.Authorization,'Bearer '+providerKey);
      generations++; await wait(25);
      if(failNext){failNext=false; return new Response(null,{status:503});}
      const {n,prompt}=JSON.parse(init.body);
      const data=Array.from({length:n},(_,i)=>({b64_json:pngs[i%pngs.length]}));
      if(prompt==='mixed sources') data[1]={url:offlineSource};
      return Response.json({data});
    }
    if(url===offlineSource) return new Response(null,{status:404});
    unexpectedRequests.push(url);
    throw new Error('Unexpected external request in test');
  });
  const anonymous=makeJar(), jarA=makeJar(), jarB=makeJar();
  const adminBody={email:' First@LOC.CC ',password:randomUUID()}, member={email:'second@loc.cc',password:randomUUID()};
  assert.equal((await invoke(anonymous,'generate','POST',{prompt:'cat'})).status,401);
  assert.equal((await invoke(jarA,'auth/register','POST',{...adminBody,email:'wrong@example.com'})).status,400);
  const candidates=[jarA,jarB];
  const attempts=await Promise.all(candidates.map(j=>invoke(j,'auth/register','POST',adminBody)));
  assert.deepEqual(attempts.map(x=>x.status).sort(),[200,409]);
  const winner=attempts.findIndex(x=>x.status===200), admin=candidates[winner];
  assert.equal(attempts[winner].data.user.role,'admin');
  assert.equal(Number(await cmd(['GET','user:count'])),1);
  const user=makeJar(); assert.equal((await invoke(user,'auth/register','POST',member)).data.user.role,'user');
  assert.equal((await invoke(user,'admin/config')).status,403);
  assert.equal((await invoke(admin,'admin/config','PUT',{baseUrl:provider,apiKey:providerKey,allowedModels:['test-image'],defaultModel:'test-image',allowModelSelect:true,dailyLimit:2})).status,200);
  const pub=await invoke(user,'config'); assert.equal(pub.data.configured,true); assert.equal(pub.data.apiKey,undefined);
  const view=await invoke(admin,'admin/config'); assert.equal(view.data.hasApiKey,true); assert.equal(view.data.apiKey,undefined);
  const same=await invoke(admin,'admin/config','PUT',{baseUrl:provider+'/',apiKey:'',allowedModels:['test-image'],defaultModel:'test-image',dailyLimit:2}); assert.equal(same.status,200);
  assert.equal((await invoke(admin,'admin/config','PUT',{baseUrl:'https://different.test.invalid/v1',apiKey:'',defaultModel:'test-image'})).status,400);
  assert.equal((await invoke(admin,'admin/fetch-models','POST',{baseUrl:'https://different.test.invalid/v1',apiKey:''})).status,400);
  const session=user.get('ai_session'); assert.equal(session.httpOnly,true);
  assert.equal((await invoke(user,'generate','POST',{prompt:'box',n:2})).status,400);
  const start=Date.parse('2026-12-29T15:00:00Z');
  const clock=t.mock.method(Date,'now',()=>start);
  failNext=true; assert.equal((await invoke(user,'generate','POST',{prompt:'provider failure'})).status,502);
  assert.equal((await invoke(user,'auth/me')).data.quota.remaining,2);
  assert.deepEqual(await page(user),{records:[],nextCursor:null,limit:50});
  const adminEmail=adminBody.email.trim().toLowerCase();
  const input={negative_prompt:'blur',size:'512x512',steps:21,model:'test-image',email:adminEmail};
  const before=generations;
  const prompts=['hidden bird','hidden cat','hidden fox'];
  const batch=await Promise.all(prompts.map(prompt=>invoke(user,'generate','POST',{...input,prompt})));
  assert.deepEqual(batch.map(x=>x.status).sort(),[200,200,429]); assert.equal(generations-before,2);
  assert.equal((await invoke(user,'auth/me')).data.quota.remaining,0);
  const expected=new Map();
  for(const [i,{status,data}] of batch.entries()) if(status===200) {
    assert.deepEqual(data.images,[{b64_json:pngs[0]}]); assert.equal(data.quota.limit,2);
    assert.equal(data.history.status,'saved'); assert.match(data.history.id,albumId);
    expected.set(data.history.id,prompts[i]);
  }
  assert.equal(expected.size,2,'two same-millisecond successes get distinct IDs');
  const userId=expected.keys().next().value;
  const userPage=await page(user);
  assert.deepEqual(userPage.records.map(r=>r.id).sort(),[...expected.keys()].sort(),'only successful requests appear');
  assert.equal(userPage.nextCursor,null);
  for(const r of userPage.records) {
    assert.deepEqual(r,{id:r.id,createdAt:start,prompt:expected.get(r.id),negativePrompt:input.negative_prompt,
      model:input.model,size:input.size,steps:input.steps,count:1,
      images:[{previewUrl:`/api/history/${r.id}/image/0`,sourceUrl:null}]});
  }
  const adminIds=[];
  for(let i=0;i<3;i++) {
    const {status,data}=await invoke(admin,'generate','POST',{prompt:`admin print ${i}`,n:i===0?2:1});
    assert.equal(status,200); assert.equal(data.quota.unlimited,true); assert.equal(data.history.status,'saved');
    assert.match(data.history.id,albumId); adminIds.push(data.history.id);
  }
  await invoke(user,'auth/logout','POST'); assert.equal((await invoke(user,'auth/me')).status,401);
  assert.equal((await list(user)).status,401);
  assert.equal((await invoke(user,'auth/login','POST',{...member,password:randomUUID()})).status,401);
  assert.equal((await invoke(user,'auth/login','POST',member)).status,200);
  assert.notEqual(user.get('ai_session').value,session.value);
  assert.equal((await invoke(user,'auth/me')).data.quota.remaining,0);
  assert.deepEqual(await page(user),userPage,'album survives a new login/session');
  const outsider=makeJar();
  const peer={email:'third@loc.cc',password:randomUUID()};
  assert.equal((await invoke(outsider,'auth/register','POST',peer)).data.user.role,'user');
  await t.test('list, detail and binary thumbnails use only the session and never generate or reserve quota',async()=>{
    const calls=generations, reservations=quotaEvals;
    const quota=async jar=>(await invoke(jar,'auth/me')).data.quota;
    const beforeQuota=await Promise.all([user,admin,outsider].map(quota));
    const targetingUser={email:member.email};
    for(const r of [await list(anonymous,targetingUser), await detail(anonymous,userId,targetingUser),
      await preview(anonymous,userId,0,targetingUser)]) assert.equal(r.status,401);
    assert.deepEqual(await page(user,{email:adminEmail}),userPage);
    assert.deepEqual((await page(admin,targetingUser)).records.map(r=>r.id).sort(),[...adminIds].sort());
    assert.deepEqual((await page(outsider,targetingUser)).records,[]);
    for(const [jar,id,query] of [[outsider,userId,targetingUser],[admin,userId,targetingUser],[user,adminIds[0],{email:adminEmail}]]) {
      assert.equal((await detail(jar,id,query)).status,404);
      assert.equal((await preview(jar,id,0,query)).status,404);
    }
    const own=await detail(user,userId,{email:peer.email});
    assert.equal(own.status,200); assert.deepEqual(own.data,{record:userPage.records.find(r=>r.id===userId)});
    const first=checkPreview(await preview(user,userId,0,{email:adminEmail}));
    assert.deepEqual(checkPreview(await preview(user,userId)),first,'repeat read returns the stored preview');
    assert.equal((await preview(user,userId,1)).status,404,'missing slot');
    const two=await detail(admin,adminIds[0]); assert.equal(two.status,200);
    assert.equal(two.data.record.count,2);
    assert.deepEqual(two.data.record.images,[0,1].map(i=>({previewUrl:`/api/history/${adminIds[0]}/image/${i}`,sourceUrl:null})));
    const thumbs=[]; for(const i of [0,1]) thumbs.push(checkPreview(await preview(admin,adminIds[0],i)));
    // These tiny PNG fixtures already fit the preview limits and are stored as-is.
    assert.deepEqual(thumbs,pngs.map(s=>Buffer.from(s,'base64')),'serve the raw stored bytes for each slot, in order');
    assert.deepEqual(await Promise.all([user,admin,outsider].map(quota)),beforeQuota);
    assert.equal(quotaEvals,reservations,'reads never reserve or release quota');
    assert.equal(generations,calls,'reads never call the model');
  });
  const {todayKey}=await import(new URL('lib/config.ts',root));
  clock.mock.mockImplementation(()=>Date.parse('2026-12-29T15:59:59.999Z'));
  assert.equal(todayKey(),'2026-12-29'); clock.mock.mockImplementation(()=>Date.parse('2026-12-29T16:00:00Z'));
  assert.equal(todayKey(),'2026-12-30');
  await cmd(['SET', `quota:${member.email}:2026-12-29`, '2']);
  clock.mock.mockImplementation(()=>Date.parse('2026-12-29T15:59:59.999Z'));
  assert.equal((await invoke(user,'auth/me')).data.quota.remaining,0);
  clock.mock.mockImplementation(()=>Date.parse('2026-12-29T16:00:00Z'));
  assert.equal((await invoke(user,'auth/me')).data.quota.remaining,2);

  await t.test('archive write failure keeps the generated image and charges exactly once',async()=>{
    const calls=generations;
    failAlbumOnce=true;
    const {status,data}=await invoke(user,'generate','POST',{prompt:'print despite archive outage'});
    assert.equal(status,200); assert.equal(injected,1,'the marked archive EVAL must actually be attempted');
    assert.deepEqual(data.history,{id:null,status:'failed'}); assert.deepEqual(data.images,[{b64_json:pngs[0]}]);
    assert.deepEqual(data.quota,{used:1,limit:2,remaining:1,unlimited:false});
    assert.deepEqual((await invoke(user,'auth/me')).data.quota,data.quota);
    assert.deepEqual(await page(user),userPage,'no phantom receipt or list entry');
    assert.equal(generations,calls+1);
    const recovered=await invoke(user,'generate','POST',{prompt:'archive is back'});
    assert.equal(recovered.status,200); assert.equal(recovered.data.history.status,'saved');
    assert.equal(recovered.data.quota.remaining,0); assert.equal(injected,1);
    const records=(await page(user)).records;
    assert.deepEqual(records.map(r=>r.id).sort(),[...expected.keys(),recovered.data.history.id].sort());
  });

  const {saveHistory}=await import(new URL('lib/history.ts',root));
  const seed={prompt:'test print',negativePrompt:'',size:'512x512',steps:null,model:'test-image',images:[{b64_json:pngs[0]}]};
  await t.test('an unavailable source gives a partial receipt without losing the other preview or original URL',async()=>{
    const result=await invoke(admin,'generate','POST',{prompt:'mixed sources',n:2});
    assert.equal(result.status,200); assert.equal(result.data.quota.unlimited,true);
    assert.deepEqual(result.data.images,[{b64_json:pngs[0]},{url:offlineSource}]);
    const receipt=result.data.history; assert.equal(receipt.status,'partial'); assert.match(receipt.id,albumId);
    const {status,data}=await detail(admin,receipt.id); assert.equal(status,200);
    assert.equal(data.record.count,2);
    assert.deepEqual(data.record.images,[{previewUrl:`/api/history/${receipt.id}/image/0`,sourceUrl:null},{previewUrl:null,sourceUrl:offlineSource}]);
    checkPreview(await preview(admin,receipt.id)); assert.equal((await preview(admin,receipt.id,1)).status,404);
    assert.equal((await detail(user,receipt.id)).status,404,'even a source-only slot belongs to its account');
  });
  await t.test('eight per page, exclusive stable cursors, newest fifty per account; stale IDs and images disappear',async()=>{
    const calls=generations, reservations=quotaEvals;
    const peerQuota=(await invoke(outsider,'auth/me')).data.quota;
    const otherPage=await page(user);
    // Two unequivocally oldest records, then groups of three sharing a millisecond across page boundaries.
    const seedStart=Date.now()+1000, seeded=[];
    for(let i=0;i<52;i++) {
      const now=seedStart+(i<2 ? i : 2+Math.floor((i-2)/3)); clock.mock.mockImplementation(()=>now);
      const prompt=`numbered print ${i}`;
      const receipt=await saveHistory(peer.email,{...seed,prompt});
      assert.equal(receipt.status,'saved'); assert.match(receipt.id,albumId);
      seeded.push({id:receipt.id,prompt,createdAt:now});
    }
    const seen=[], cursors=new Set(), sizes=[];
    let cursor=null;
    for(let i=0;i<7;i++) { // Hard bound: a broken/repeating cursor cannot loop forever.
      const result=await page(outsider,cursor===null?{}:{before:cursor});
      sizes.push(result.records.length);
      seen.push(...result.records.map(({id,prompt,createdAt})=>({id,prompt,createdAt})));
      cursor=result.nextCursor;
      if(i<6) {
        assert.equal(typeof cursor,'string'); assert.ok(cursor.length && !cursors.has(cursor),'cursor advances');
        cursors.add(cursor);
      } else assert.equal(cursor,null);
    }
    assert.deepEqual(sizes,[8,8,8,8,8,8,2]); assert.equal(new Set(seen.map(r=>r.id)).size,50);
    // Require newest first, but don't presume a particular tie-breaker or cursor encoding.
    const byId=items=>[...items].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
    assert.deepEqual(byId(seen),byId(seeded.slice(2)));
    assert.ok(seen.every((r,i)=>i===0 || seen[i-1].createdAt>=r.createdAt),'pages are newest to oldest');
    for(const {id} of seeded.slice(0,2)) {
      assert.equal((await detail(outsider,id)).status,404); assert.equal((await preview(outsider,id)).status,404);
    }
    assert.equal((await detail(outsider,seen.at(-1).id)).status,200);
    checkPreview(await preview(outsider,seen.at(-1).id));
    assert.deepEqual(await page(user),otherPage,'one account overflowing cannot evict another album');
    assert.deepEqual((await invoke(outsider,'auth/me')).data.quota,peerQuota);
    assert.equal(generations,calls); assert.equal(quotaEvals,reservations);
  });
  assert.deepEqual(unexpectedRequests,[],'only mocked Redis and model transports may be used');
});
