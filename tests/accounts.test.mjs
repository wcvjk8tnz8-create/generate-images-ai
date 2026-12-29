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
const invoke = async (jar, route, method='GET', body) => {
  const { [method]: handler } = await import(new URL(`app/api/${route}/route.ts`, root));
  const response = await jars.run(jar, () => handler(new Request(`https://app.test.invalid/api/${route}`, {method, ...(body ? {body:JSON.stringify(body),headers:{'content-type':'application/json'}} : {})})));
  return {status:response.status, data:await response.json()};
};

test('server account, shared settings and daily quota workflow', {timeout:90_000}, async t => {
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
  let generations=0, failNext=false;
  t.mock.method(globalThis,'fetch',async (url, init) => {
    url=String(url);
    if(url===process.env.UPSTASH_REDIS_REST_URL || url===process.env.UPSTASH_REDIS_REST_URL+'/pipeline') {
      const body=JSON.parse(init.body);
      return Response.json(url.endsWith('/pipeline') ? await Promise.all(body.map(async c=>({result:await cmd(c)}))) : {result:await cmd(body)});
    }
    if(url===provider+'/images/generations') {
      assert.equal(init.headers.Authorization,'Bearer '+providerKey);
      generations++; await wait(25);
      if(failNext){failNext=false; return new Response(null,{status:503});}
      return Response.json({data:[{url:'https://images.test.invalid/cat.png'}]});
    }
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
  failNext=true; assert.equal((await invoke(user,'generate','POST',{prompt:'cat'})).status,502);
  assert.equal((await invoke(user,'auth/me')).data.quota.remaining,2);
  const clock=t.mock.method(Date,'now',()=>Date.parse('2026-12-29T15:00:00Z'));
  const before=generations;
  const batch=await Promise.all(Array.from({length:3},()=>invoke(user,'generate','POST',{prompt:'hide and seek'})));
  assert.deepEqual(batch.map(x=>x.status).sort(),[200,200,429]); assert.equal(generations-before,2);
  assert.equal((await invoke(user,'auth/me')).data.quota.remaining,0);
  for(let i=0;i<3;i++) assert.equal((await invoke(admin,'generate','POST',{prompt:'cat'})).data.quota.unlimited,true);
  await invoke(user,'auth/logout','POST'); assert.equal((await invoke(user,'auth/me')).status,401);
  assert.equal((await invoke(user,'auth/login','POST',{...member,password:randomUUID()})).status,401);
  assert.equal((await invoke(user,'auth/login','POST',member)).status,200);
  assert.equal((await invoke(user,'auth/me')).data.quota.remaining,0);
  const {todayKey}=await import(new URL('lib/config.ts',root));
  clock.mock.mockImplementation(()=>Date.parse('2026-12-29T15:59:59.999Z'));
  assert.equal(todayKey(),'2026-12-29'); clock.mock.mockImplementation(()=>Date.parse('2026-12-29T16:00:00Z'));
  assert.equal(todayKey(),'2026-12-30');
  await cmd(['SET', `quota:${member.email}:2026-12-29`, '2']);
  clock.mock.mockImplementation(()=>Date.parse('2026-12-29T15:59:59.999Z'));
  assert.equal((await invoke(user,'auth/me')).data.quota.remaining,0);
  clock.mock.mockImplementation(()=>Date.parse('2026-12-29T16:00:00Z'));
  assert.equal((await invoke(user,'auth/me')).data.quota.remaining,2);
});
