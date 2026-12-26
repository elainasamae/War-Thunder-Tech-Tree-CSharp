import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { once } from 'node:events';
import { createRoutedFetch, createRateLimitStore, keepDirectoryOwner } from './routed-fetch.mjs';
import { mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createConnectProxy } from './connect-proxy.mjs';
import { classify, publicAddresses, isPublicIPv4 } from './policy.mjs';

test('primary first, failure fallback, cooldown, automatic recovery',async()=>{
 let time=0,broken=true;const calls=[];
 const r=createRoutedFetch({primaryDispatcher:'p',directDispatcher:'d',now:()=>time,
 fetchImpl:async(req,opts)=>{calls.push(opts.dispatcher);if(opts.dispatcher==='p'&&broken)throw Error('tunnel');return new Response('ok');}});
 assert.equal(await(await r.fetch('https://api.github.com/a')).text(),'ok');
 await r.fetch('https://api.github.com/a');broken=false;time=16000;await r.fetch('https://api.github.com/a');
 assert.deepEqual(calls,['p','d','d','p']);assert.equal(r.counters.recovered,1);
});
test('retryable HTTP statuses and Range/stream intact',async()=>{
 for(const status of [403,408,500,503,599]){
  let calls=0;
  const r=createRoutedFetch({primaryDispatcher:'p',fetchImpl:async(req,opts)=>{
   calls++;assert.equal(req.headers.get('range'),'bytes=2-5');
   return opts.dispatcher==='p'?new Response('bad',{status}):new Response('data',{status:206});
  }});
  assert.equal((await r.fetch('https://warthunder.com/a',{headers:{Range:'bytes=2-5'}})).status,206);assert.equal(calls,2);
 }
});
test('arbitrary POST never replayed; read-only market form is replayed',async()=>{
 let calls=0;const r=createRoutedFetch({fetchImpl:async()=>{calls++;throw Error('down');}});
 await assert.rejects(r.fetch('https://warthunder.com/a',{method:'POST',body:'x'}));assert.equal(calls,1);
 const calls2=[];const r2=createRoutedFetch({primaryDispatcher:'p',fetchImpl:async(req,o)=>{
  calls2.push(String(o.body));if(o.dispatcher==='p')throw Error('down');return new Response('ok');}});
 await r2.fetch('https://market-proxy.gaijin.net/web',{method:'POST',
 headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({action:'cln_market_search',token:'fixture'})});
 assert.equal(calls2.length,2);assert.equal(calls2[0],calls2[1]);
});

test('only exact public launcher inventory POST forms qualify for fallback',async()=>{
 for(const host of ['yupmaster.gaijinent.com','yupmaster-proxy-01.gaijin.net','yupmaster-proxy-02.gaijin.net']){
  for(const path of ['/yuitem/get_version.php','/yuitem/get_yup.php','/launcher/cdn_conf.php']){
   const calls=[];const router=createRoutedFetch({primaryDispatcher:'p',directDispatcher:'d',rateLimits:new Map(),
    fetchImpl:async(request,options)=>{calls.push({dispatcher:options.dispatcher,body:String(options.body)});if(options.dispatcher==='p')throw Error('fixture primary offline');return new Response('ok');}});
   const response=await router.fetch('https://'+host+path,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'proj=warthunder'});
   assert.equal(await response.text(),'ok');assert.deepEqual(calls,[{dispatcher:'p',body:'proj=warthunder'},{dispatcher:'d',body:'proj=warthunder'}]);
  }
 }
 for(const [host,path,body,type] of [
  ['yupmaster.gaijinent.com','/yuitem/get_yup.php?tag=dev','proj=warthunder','application/x-www-form-urlencoded'],
  ['yupmaster.gaijinent.com','/yuitem/other.php','proj=warthunder','application/x-www-form-urlencoded'],
  ['seed-gc-lx-01.cdn.gaijin.net','/yuitem/get_yup.php','proj=warthunder','application/x-www-form-urlencoded'],
  ['yupmaster.gaijinent.com','/yuitem/get_yup.php','proj=warthunder&tag=dev','application/x-www-form-urlencoded'],
  ['yupmaster.gaijinent.com','/yuitem/get_yup.php','proj=warthunder&proj=other','application/x-www-form-urlencoded'],
  ['yupmaster.gaijinent.com','/yuitem/get_yup.php','proj=warthunder','text/plain'],
 ]){
  let calls=0;const router=createRoutedFetch({rateLimits:new Map(),fetchImpl:async()=>{calls++;throw Error('fixture offline');}});
  await assert.rejects(router.fetch('https://'+host+path,{method:'POST',headers:{'Content-Type':type},body}));assert.equal(calls,1);
 }
 let calls=0;const router=createRoutedFetch({rateLimits:new Map(),fetchImpl:async()=>{calls++;return new Response('limited',{status:429,headers:{'Retry-After':'60'}});}});
 assert.equal((await router.fetch('https://yupmaster.gaijinent.com/yuitem/get_yup.php',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'proj=warthunder'})).status,429);
 assert.equal(calls,1,'Rate limits must never switch egress for these forms');
});
test('abort never falls back',async()=>{
 const c=new AbortController();let calls=0;
 const r=createRoutedFetch({fetchImpl:async()=>{calls++;c.abort();throw Error('cancelled');}});
 await assert.rejects(r.fetch('https://warthunder.com/a',{signal:c.signal}));assert.equal(calls,1);
});
test('loopback direct; unknown external denied; redirect blocked before next request',async()=>{
 const calls=[];const r=createRoutedFetch({localDispatcher:'l',fetchImpl:async(req,o)=>{
  calls.push(o.dispatcher);return new Response(null,{status:302,headers:{location:'http://127.0.0.1:3107/admin'}});}});
 await r.fetch('http://127.0.0.1:3107/');assert.deepEqual(calls,['l']);
 await assert.rejects(r.fetch('https://unknown.example/a'),/DESTINATION_DENIED/);
 await assert.rejects(r.fetch('https://warthunder.com/a'),/REDIRECT_DESTINATION_DENIED/);assert.equal(calls.length,2);
});
test('redirects follow allowlisted hops, strip credentials, preserve manual and error',async()=>{
 const requests=[];
 const r=createRoutedFetch({fetchImpl:async(req,o)=>{
  requests.push(req);return req.url.includes('warthunder.com')?new Response(null,{status:302,headers:{location:'https://api.github.com/end'}}):new Response('done');
 }});
 const res=await r.fetch('https://warthunder.com/a',{headers:{Cookie:'fixture',Authorization:'fixture'}});
 assert.equal(await res.text(),'done');assert.equal(res.redirected,true);assert.equal(requests[1].headers.has('cookie'),false);
 assert.equal(requests[1].headers.has('authorization'),false);
 assert.equal((await r.fetch('https://warthunder.com/a',{redirect:'manual'})).status,302);
 await assert.rejects(r.fetch('https://warthunder.com/a',{redirect:'error'}));
});
test('DNS rebinding, metadata, mapped IPv6 and non-source ports rejected',async()=>{
 for(const ip of ['127.0.0.1','10.0.0.1','169.254.169.254','100.100.100.200','192.168.1.1','::ffff:127.0.0.1','::1'])assert.equal(isPublicIPv4(ip),false);
 assert.equal(isPublicIPv4('8.8.8.8'),true);
 await assert.rejects(publicAddresses('warthunder.com',async()=>[{address:'8.8.8.8'},{address:'127.0.0.1'}]),/NON_PUBLIC_DNS/);
 assert.throws(()=>classify(new URL('https://warthunder.com:444/a')));
});

test('official YUP masters and regional game CDN hosts retain HTTPS, port and DNS restrictions',async()=>{
 for(const host of ['yupmaster.gaijinent.com','yupmaster-proxy-01.gaijin.net','yupmaster-proxy-02.gaijin.net',
  'seed-gc-lx-01.cdn.gaijin.net','02.seed-av-ru-techcity-01-sub2.cdn.gaijin.net']){
  assert.equal(classify(new URL('https://'+host+'/content/')),'source');
  assert.throws(()=>classify(new URL('http://'+host+'/content/')),/DESTINATION_DENIED/);
  assert.throws(()=>classify(new URL('https://'+host+':444/content/')),/DESTINATION_DENIED/);
  assert.throws(()=>classify(new URL('https://fixture@'+host+'/content/')),/URL_CREDENTIALS_DENIED/);
  await assert.rejects(publicAddresses(host,async()=>[{address:'8.8.8.8'},{address:'169.254.169.254'}]),/NON_PUBLIC_DNS/);
 }
 for(const host of ['cdn.gaijin.net.evil.example','evilcdn.gaijin.net','gaijin.net','cdn.gaijin.net',
  'yupmaster-proxy-03.gaijin.net','seed-gc-lx-01.cdn.gaijin.net.evil.example'])
  assert.throws(()=>classify(new URL('https://'+host+'/')),/DESTINATION_DENIED/);
 // Explicit custom policies stay closed even for official hosts.
 assert.throws(()=>classify(new URL('https://seed-gc-lx-01.cdn.gaijin.net/'),new Set(['warthunder.com'])),/DESTINATION_DENIED/);
});
test('real loopback CONNECT fixture tunnels opaque bytes and denies destinations',async()=>{
 const echo=net.createServer(s=>s.pipe(s));echo.listen(0,'127.0.0.1');await once(echo,'listening');
 const proxy=createConnectProxy({resolve:async()=>[{address:'8.8.8.8'}],
 connect:()=>net.connect({host:'127.0.0.1',port:echo.address().port})});
 proxy.server.listen(0,'127.0.0.1');await once(proxy.server,'listening');
 async function exchange(target,payload=''){
  const c=net.connect(proxy.server.address().port,'127.0.0.1');await once(c,'connect');
  c.write('CONNECT '+target+' HTTP/1.1\r\nHost: '+target+'\r\n\r\n'+payload);
  let data='';for await(const chunk of c){data+=chunk;if(data.includes('403')||data.includes('opaque-fixture')){c.destroy();break;}}
  return data;
 }
 try{
  assert.match(await exchange('warthunder.com:443','opaque-fixture'),/200 Connection Established[\s\S]*opaque-fixture/);
  assert.match(await exchange('seed-gc-lx-01.cdn.gaijin.net:443','opaque-fixture'),/200 Connection Established[\s\S]*opaque-fixture/);
  assert.match(await exchange('yupmaster-proxy-01.gaijin.net:443','opaque-fixture'),/200 Connection Established[\s\S]*opaque-fixture/);
  assert.match(await exchange('seed-gc-lx-01.cdn.gaijin.net.evil.example:443'),/403/);
  assert.match(await exchange('169.254.169.254:443'),/403/);
  assert.match(await exchange('warthunder.com:80'),/403/);
  assert.equal(proxy.counters.accepted,3);assert.equal(proxy.counters.denied,3);
 }finally{await proxy.close();await new Promise(r=>echo.close(r));}
});

test('body-stream failure before/after first byte opens circuit without mixing bytes',async()=>{
 for(const partial of [false,true]){
  const calls=[];let reads=0;
  const r=createRoutedFetch({primaryDispatcher:'p',directDispatcher:'d',fetchImpl:async(req,o)=>{
   calls.push(o.dispatcher);
   return o.dispatcher==='p'?new Response(new ReadableStream({pull(c){
    if(partial && reads++===0)c.enqueue(new TextEncoder().encode('part'));
    else c.error(Error('fixture body failure'));
   }})):new Response('complete');
  }});
  const response=await r.fetch('https://warthunder.com/a');
  await assert.rejects(response.text(),/fixture body failure/);
  assert.deepEqual(calls,['p']);
  assert.equal(await(await r.fetch('https://warthunder.com/a')).text(),'complete');
  assert.deepEqual(calls,['p','d']);assert.equal(r.counters.bodyErrors,1);
 }
});
test('primary header timeout reserves caller budget and body outlives header deadline',async()=>{
 const r=createRoutedFetch({primaryDispatcher:'p',attemptTimeoutMs:15,fetchImpl:async(req,o)=>{
  if(o.dispatcher==='p')return new Promise((resolve,reject)=>o.signal.addEventListener('abort',()=>reject(o.signal.reason),{once:true}));
  return new Response('fallback');
 }});
 assert.equal(await(await r.fetch('https://warthunder.com/a',{signal:AbortSignal.timeout(500)})).text(),'fallback');
 const r2=createRoutedFetch({attemptTimeoutMs:10,fetchImpl:async(req,o)=>new Response(new ReadableStream({
  start(c){setTimeout(()=>{if(o.signal.aborted)c.error(o.signal.reason);else{c.enqueue(new TextEncoder().encode('slow'));c.close();}},30);}
 }))});
 assert.equal(await(await r2.fetch('https://warthunder.com/a')).text(),'slow');
});
test('consumer cancellation reaches underlying stream',async()=>{
 let cancelled=false;
 const r=createRoutedFetch({fetchImpl:async()=>new Response(new ReadableStream({cancel(){cancelled=true;}}))});
 await(await r.fetch('https://warthunder.com/a')).body.cancel();assert.equal(cancelled,true);
});



test('429 preserves upstream response and never changes route or queues callers',async()=>{
 let time=1000;const calls=[];
 const r=createRoutedFetch({primaryDispatcher:'p',directDispatcher:'d',now:()=>time,rateLimits:new Map(),
  fetchImpl:async(req,opts)=>{calls.push(opts.dispatcher);return new Response('upstream limit',{
   status:429,statusText:'Slow down',headers:{'retry-after':'2','x-fixture':'retained'},
  });}});
 const original=await r.fetch('https://warthunder.com/a');
 assert.equal(original.status,429);assert.equal(original.statusText,'Slow down');
 assert.equal(original.headers.get('x-fixture'),'retained');assert.equal(await original.text(),'upstream limit');
 time=1001;
 const waiting=await Promise.all(Array.from({length:25},()=>r.fetch('https://warthunder.com/b')));
 for(const response of waiting){assert.equal(response.status,429);assert.equal(response.headers.get('retry-after'),'2');}
 assert.deepEqual(calls,['p']);assert.equal(r.counters.fallback,0);assert.equal(r.counters.primaryFailures,0);
 assert.equal(r.counters.rateLimited,1);assert.equal(r.counters.cooldownBlocked,25);assert.equal(r.circuits.size,0);
 time=2999;assert.equal((await r.fetch('https://warthunder.com/c')).headers.get('retry-after'),'1');
 time=3000;assert.equal((await r.fetch('https://warthunder.com/c')).status,429);assert.deepEqual(calls,['p','p']);
});

test('Retry-After seconds, HTTP dates, zero, past dates, malformed and huge values',async()=>{
 const time=Date.parse('Wed, 11 Nov 2026 00:00:00 GMT');
 for(const [value,expected] of [
  ['120',time+120000],['Wed, 11 Nov 2026 00:02:00 GMT',time+120000],
  ['0',time],['Tue, 10 Nov 2026 23:59:00 GMT',time],
  [null,time+60000],['',time+60000],['invalid',time+60000],['1.5',time+60000],['-1',time+60000],
  ['9'.repeat(400),Number.MAX_SAFE_INTEGER],
 ]){
  const r=createRoutedFetch({rateLimits:new Map(),now:()=>time,fetchImpl:async()=>new Response(null,{
   status:429,headers:value===null?{}:{'retry-after':value},
  })});
  assert.equal((await r.fetch('https://warthunder.com/a')).status,429);
  assert.equal(r.rateLimits.get('warthunder.com'),expected,value);
 }
});

test('cooldown is shared across router instances in this process but scoped by host',async()=>{
 const host='shared-fixture.example',other='other-fixture.example',hosts=new Set([host,other]);
 let calls=0;
 const options={hosts,fetchImpl:async req=>{calls++;return new Response(null,{
  status:new URL(req.url).hostname===host?429:200,headers:{'retry-after':'60'},
 });}};
 const first=createRoutedFetch(options),second=createRoutedFetch(options);
 try{
  await first.fetch('https://'+host+'/a');
  const limited=await second.fetch('https://'+host+'/b');
  assert.equal(limited.status,429);assert.equal(calls,1);
  assert.equal((await second.fetch('https://'+other+'/')).status,200);assert.equal(calls,2);
 }finally{first.rateLimits.delete(host);first.rateLimits.delete(other);}
});

test('all source methods obey cooldown; approved replay POST does not fall back on 429',async()=>{
 const requests=[
  {method:'GET'}, {method:'HEAD'}, {method:'POST',body:'opaque'},
  {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({
   gameType:'randomBattle',gameMode:['realistic'],page:1,limit:20,
  })},
 ];
 for(const init of requests){
  let calls=0;const r=createRoutedFetch({rateLimits:new Map(),fetchImpl:async()=>{
   calls++;return new Response(null,{status:429,headers:{'retry-after':'60'}});
  }});
  assert.equal((await r.fetch('https://warthunder.com/en/api/replay',init)).status,429);
  const next=await r.fetch('https://warthunder.com/en/api/replay',init);
  assert.equal(next.status,429);assert.equal(calls,1);assert.equal(r.counters.fallback,0);
  if(init.method==='HEAD')assert.equal(next.body,null);
 }
});

test('fallback 429 also blocks all routes until the upstream deadline',async()=>{
 let time=0;const calls=[];
 const r=createRoutedFetch({rateLimits:new Map(),now:()=>time,primaryDispatcher:'p',directDispatcher:'d',
  fetchImpl:async(req,opts)=>{
   calls.push(opts.dispatcher);
   if(opts.dispatcher==='p' && time===0)throw Error('transport fixture');
   return opts.dispatcher==='d'?new Response(null,{status:429,headers:{'retry-after':'60'}}):new Response('ok');
  }});
 assert.equal((await r.fetch('https://warthunder.com/a')).status,429);
 time=1000;assert.equal((await r.fetch('https://warthunder.com/b')).status,429);assert.deepEqual(calls,['p','d']);
 time=60000;assert.equal((await r.fetch('https://warthunder.com/c')).status,200);assert.deepEqual(calls,['p','d','p']);
});

test('a concurrent 429 prevents fallback after another primary transport failure',async()=>{
 let fail;const calls=[];
 const r=createRoutedFetch({rateLimits:new Map(),primaryDispatcher:'p',directDispatcher:'d',fetchImpl:async(req,opts)=>{
  calls.push([req.url,opts.dispatcher]);
  if(req.url.endsWith('/pending'))return new Promise((resolve,reject)=>{fail=reject;});
  return new Response(null,{status:429,headers:{'retry-after':'60'}});
 }});
 const pending=r.fetch('https://warthunder.com/pending');
 await r.fetch('https://warthunder.com/limited');fail(Error('transport fixture'));
 assert.equal((await pending).status,429);assert.equal(calls.length,2);assert.equal(r.counters.fallback,0);
});

test('in-flight responses cannot shorten a longer rate-limit deadline',async()=>{
 let finish;let time=1000;
 const r=createRoutedFetch({rateLimits:new Map(),now:()=>time,fetchImpl:async req=>{
  if(req.url.endsWith('/slow'))return new Promise(resolve=>{finish=resolve;});
  return new Response(null,{status:429,headers:{'retry-after':'120'}});
 }});
 const pending=r.fetch('https://warthunder.com/slow');await r.fetch('https://warthunder.com/fast');
 time=2000;finish(new Response(null,{status:429,headers:{'retry-after':'1'}}));await pending;
 assert.equal(r.rateLimits.get('warthunder.com'),121000);
});

test('redirect hops obey destination cooldown without suppressing unrelated hosts or loopback',async()=>{
 const calls=[];const r=createRoutedFetch({rateLimits:new Map([['warthunder.com',60000]]),now:()=>0,
  fetchImpl:async req=>{calls.push(req.url);return req.url.startsWith('https://api.github.com')?
   new Response(null,{status:302,headers:{location:'https://warthunder.com/end'}}):new Response('local');}});
 const response=await r.fetch('https://api.github.com/start');
 assert.equal(response.status,429);assert.equal(response.redirected,true);assert.equal(response.url,'https://warthunder.com/end');
 assert.deepEqual(calls,['https://api.github.com/start']);
 assert.equal((await r.fetch('http://127.0.0.1:3107/')).status,200);assert.equal(calls.length,2);
});

test('aborted callers fail before a local cooldown response',async()=>{
 let calls=0;const r=createRoutedFetch({rateLimits:new Map([['warthunder.com',60000]]),now:()=>0,
  fetchImpl:async()=>{calls++;return new Response('unexpected');}});
 const controller=new AbortController();const reason=Error('cancel fixture');controller.abort(reason);
 await assert.rejects(r.fetch('https://warthunder.com/a',{signal:controller.signal}),error=>error===reason);
 assert.equal(calls,0);
});

test('429 body-stream failure does not open a direct-fallback circuit',async()=>{
 let time=0;const calls=[];
 const r=createRoutedFetch({rateLimits:new Map(),now:()=>time,primaryDispatcher:'p',directDispatcher:'d',fetchImpl:async(req,opts)=>{
  calls.push(opts.dispatcher);
  if(calls.length===1)return new Response(new ReadableStream({pull(c){c.error(Error('body fixture'));}}),{
   status:429,headers:{'retry-after':'1'},
  });
  return new Response('ok');
 }});
 await assert.rejects((await r.fetch('https://warthunder.com/a')).text(),/body fixture/);
 assert.equal(r.circuits.size,0);assert.equal((await r.fetch('https://warthunder.com/a')).status,429);
 time=1000;assert.equal((await r.fetch('https://warthunder.com/a')).status,200);assert.deepEqual(calls,['p','p']);
});

function cooldownFixture(t) {
 const directory=mkdtempSync(join(tmpdir(),'routing-cooldown-'));
 t.after(()=>{for(const name of readdirSync(directory))unlinkSync(join(directory,name));rmdirSync(directory);});
 return {directory,filePath:join(directory,'cooldowns.json')};
}

test('restart store persists only allowed host deadlines and blocks before any request',async t=>{
 const {directory,filePath}=cooldownFixture(t);let time=1000;
 const firstStore=createRateLimitStore({filePath,now:()=>time,rateLimits:new Map()});
 const first=createRoutedFetch({...firstStore,now:()=>time,fetchImpl:async()=>new Response('limit',{
  status:429,headers:{'retry-after':'120','set-cookie':'private-fixture'},
 })});
 await first.fetch('https://warthunder.com/a?token=private-fixture',{headers:{authorization:'private-fixture'}});
 firstStore.rateLimits.set('not-allowed.example',999999);firstStore.onRateLimit();
 const contents=readFileSync(filePath,'utf8');
 assert.deepEqual(JSON.parse(contents),{version:1,cooldowns:{'warthunder.com':121000}});
 assert.equal(contents.includes('private-fixture'),false);assert.deepEqual(readdirSync(directory),['cooldowns.json']);
 time=2000;let calls=0;
 const restarted=createRoutedFetch({...createRateLimitStore({filePath,now:()=>time,rateLimits:new Map()}),now:()=>time,
  fetchImpl:async()=>{calls++;return new Response('ok');}});
 assert.equal((await restarted.fetch('https://warthunder.com/b')).status,429);assert.equal(calls,0);
 time=121000;assert.equal((await restarted.fetch('https://warthunder.com/b')).status,200);assert.equal(calls,1);
});

test('restart store rejects malformed, expired, noninteger and nonallowlisted entries',t=>{
 const {filePath}=cooldownFixture(t);const logs=[];
 writeFileSync(filePath,JSON.stringify({version:1,cooldowns:{
  'warthunder.com':2000,'api.github.com':999,'wiki.warthunder.com':2000.5,
  'raw.githubusercontent.com':'2000','not-allowed.example':2000,
 }}));
 const store=createRateLimitStore({filePath,now:()=>1000,rateLimits:new Map(),log:row=>logs.push(row)});
 assert.deepEqual([...store.rateLimits],[['warthunder.com',2000]]);
 writeFileSync(filePath,'{broken');
 const malformed=createRateLimitStore({filePath,now:()=>1000,rateLimits:new Map(),log:row=>logs.push(row)});
 assert.equal(malformed.rateLimits.size,0);assert.equal(logs.at(-1).event,'download_rate_limit_store_error');
 malformed.rateLimits.set('warthunder.com',3000);malformed.onRateLimit();
 assert.equal(JSON.parse(readFileSync(filePath,'utf8')).cooldowns['warthunder.com'],3000);
});

test('restart store errors retain in-process protection; callback errors never cause fallback',async t=>{
 const {filePath}=cooldownFixture(t);const logs=[];
 writeFileSync(filePath,'not a directory');
 const store=createRateLimitStore({filePath:join(filePath,'state.json'),rateLimits:new Map(),log:row=>logs.push(row)});
 let calls=0;
 const r=createRoutedFetch({...store,fetchImpl:async()=>{calls++;return new Response(null,{status:429});}});
 await r.fetch('https://warthunder.com/a');assert.equal((await r.fetch('https://warthunder.com/a')).status,429);
 assert.equal(calls,1);assert.ok(logs.some(row=>row.operation==='write'));
 const throwing=createRoutedFetch({rateLimits:new Map(),onRateLimit:()=>{throw Error('fixture callback');},
  fetchImpl:async()=>new Response(null,{status:429})});
 assert.equal((await throwing.fetch('https://warthunder.com/a')).status,429);assert.equal(throwing.counters.fallback,0);
});


test('a state file written by root goes to the owner of its directory',()=>{
 const done=[];
 const system=uid=>({getuid:()=>uid,statSync:path=>(assert.equal(path,'/state'),{uid:989,gid:988}),chownSync:(...args)=>done.push(args)});
 keepDirectoryOwner('/state/limits.tmp','/state',system(989));
 assert.deepEqual(done,[]);
 keepDirectoryOwner('/state/limits.tmp','/state',system(0));
 assert.deepEqual(done,[['/state/limits.tmp',989,988]]);
});

test('preload wiring persists cooldown and restores it in a fresh offline process',t=>{
 const {filePath}=cooldownFixture(t);
 // Stub dispatchers only; use the real preload/router/store. Neither child may
 // call native fetch or connect to the fixture URL.
 const undiciStub='data:text/javascript,'+encodeURIComponent('export class Agent {} export class ProxyAgent {}');
 const loader='data:text/javascript,'+encodeURIComponent(
  'export async function resolve(specifier,context,next){return specifier==="undici"?{url:'+JSON.stringify(undiciStub)+',shortCircuit:true}:next(specifier,context);}'
 );
 const preloadUrl=new URL('./preload.mjs',import.meta.url).href;
 function run(restarted){
  const script='import assert from "node:assert/strict";'+
   'let calls=0;globalThis.fetch=async()=>{calls++;'+(restarted?'throw Error("cooldown bypassed");':
    'return new Response(null,{status:429,headers:{"retry-after":"120"}});')+'};'+
   'await import('+JSON.stringify(preloadUrl)+');'+
   'assert.equal((await fetch("https://warthunder.com/offline-fixture")).status,429);'+
   'assert.equal(calls,'+(restarted?0:1)+');';
  const child=spawnSync(process.execPath,['--loader',loader,'--input-type=module','-e',script],{
   encoding:'utf8',env:{...process.env,NODE_OPTIONS:'',WT_DOWNLOAD_RATE_LIMIT_FILE:filePath},timeout:10000,
  });
  assert.equal(child.status,0,child.stderr+'\n'+child.stdout);
 }
 run(false);assert.ok(JSON.parse(readFileSync(filePath,'utf8')).cooldowns['warthunder.com']>Date.now());
 run(true);
});

test('public userinfo 403 is returned without switching egress', async () => {
  for (const path of ['/zh/community/userinfo/', '/zh/community/userinfo']) {
    const calls = [];
    const router = createRoutedFetch({ primaryDispatcher: 'p', directDispatcher: 'd', rateLimits: new Map(), fetchImpl: async (request, options) => {
      calls.push(options.dispatcher);
      return new Response('Access challenge', { status: 403 });
    }});
    const response = await router.fetch(`https://warthunder.com${path}?nick=Pilot`, { redirect: 'error' });
    assert.equal(response.status, 403);
    assert.equal(await response.text(), 'Access challenge');
    assert.deepEqual(calls, ['p']);
    assert.equal(router.counters.fallback, 0);
  }
});
