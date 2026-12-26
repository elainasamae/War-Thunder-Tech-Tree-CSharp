import { chownSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { SOURCE_HOSTS, YUP_MASTER_HOSTS, classify } from './policy.mjs';

const sharedRateLimits=new Map();
const DEFAULT_RATE_LIMIT_MS=60000;
function retryAfterDeadline(value,time,fallbackMs) {
  const raw=value?.trim();
  // Delta-seconds must be an integer. Do not let Date.parse interpret malformed
  // numeric values (e.g. "1.5" or "-1") as calendar dates.
  if(raw && /^\d+$/.test(raw))return Math.min(Number.MAX_SAFE_INTEGER,time+Number(raw)*1000);
  const date=raw && /^[A-Za-z]/.test(raw)?Date.parse(raw):NaN;
  return Number.isFinite(date)?Math.max(time,date):time+fallbackMs;
}

// The state files belong to the site service's user, but root tasks (the data update) write them as well. A file
// left to root could not be read by the service again: hand it to the owner of its directory.
export function keepDirectoryOwner(file,directory=dirname(file),system={getuid:process.getuid?.bind(process),statSync,chownSync}) {
  if(system.getuid?.()!==0)return;
  const {uid,gid}=system.statSync(directory);
  system.chownSync(file,uid,gid);
}

// Store only allowlisted hostnames and absolute deadlines. The atomic snapshot
// survives ordinary process restarts; it is not a distributed rate-limit lock.
export function createRateLimitStore({filePath,hosts=SOURCE_HOSTS,now=Date.now,
  rateLimits=sharedRateLimits,log=()=>{}}={}) {
  function restore() {
    try{
      if(statSync(filePath).size>65536)throw Error('INVALID_COOLDOWN_STORE');
      const saved=JSON.parse(readFileSync(filePath,'utf8'));
      if(saved?.version!==1 || !saved.cooldowns || Array.isArray(saved.cooldowns) ||
        typeof saved.cooldowns!=='object')throw Error('INVALID_COOLDOWN_STORE');
      for(const [host,until] of Object.entries(saved.cooldowns)){
        if(hosts.has(host) && Number.isSafeInteger(until) && until>now())
          rateLimits.set(host,Math.max(rateLimits.get(host)||0,until));
      }
    }catch(error){
      if(error.code!=='ENOENT')log({event:'download_rate_limit_store_error',operation:'read',code:error.code||'INVALID_COOLDOWN_STORE'});
    }
  }
  restore();
  function onRateLimit() {
    // Preserve longer existing deadlines when another writer saved first.
    // Concurrent processes still require coordination outside this local store.
    restore();
    const cooldowns=Object.fromEntries([...rateLimits].filter(([host,until])=>
      hosts.has(host) && Number.isSafeInteger(until) && until>now()));
    const temporary=filePath+'.'+process.pid+'.'+randomUUID()+'.tmp';
    try{
      mkdirSync(dirname(filePath),{recursive:true});
      writeFileSync(temporary,JSON.stringify({version:1,cooldowns})+'\n',{flag:'wx',mode:0o600,flush:true});
      keepDirectoryOwner(temporary);
      renameSync(temporary,filePath);
    }catch(error){
      log({event:'download_rate_limit_store_error',operation:'write',code:error.code||'WRITE_FAILED'});
    }finally{try{unlinkSync(temporary);}catch{}}
  }
  return {rateLimits,onRateLimit};
}
const RETRY=new Set([403,408,500,501,502,503,504,505,506,507,508,510,511]);
const REDIRECT=new Set([301,302,303,307,308]);
const REPLAY_FIELDS=new Set(['gameMode','techType','gameType','findMissionValue','findUserValue','findUserType',
 'isUserOwnReplays','rankRange','timeRangeFrom','timeRangeTo','timeRangeFromDay','timeRangeFromMonth',
 'timeRangeFromTime','timeRangeToDay','timeRangeToMonth','timeRangeToTime','limit','page']);
const READ_ACTIONS=new Set(['cln_market_info','cln_market_search']);
const YUP_READ_PATHS=new Set(['/yuitem/get_version.php','/yuitem/get_yup.php','/launcher/cdn_conf.php']);

export function createRoutedFetch({fetchImpl=globalThis.fetch,primaryDispatcher,directDispatcher,localDispatcher,
  hosts=SOURCE_HOSTS,cooldownMs=15000,attemptTimeoutMs=3500,now=Date.now,log=()=>{},
  rateLimits=sharedRateLimits,rateLimitCooldownMs=DEFAULT_RATE_LIMIT_MS,onRateLimit=()=>{}}={}) {
  const circuits=new Map();
  const counters={primary:0,fallback:0,local:0,blocked:0,primaryFailures:0,recovered:0,bytesPrimary:0,bytesFallback:0,bodyErrors:0,rateLimited:0,cooldownBlocked:0};
  function cooldownResponse(url,redirected,method) {
    const until=rateLimits.get(url.hostname);
    if(!until)return;
    const remaining=until-now();
    if(remaining<=0){rateLimits.delete(url.hostname);return;}
    counters.cooldownBlocked++;
    // Fail locally rather than queue requests that would burst when the cooldown
    // expires. Callers retain their own retry budgets and cancellation behavior.
    const response=new Response(method==='HEAD'?null:'Source host rate limit cooldown',{status:429,headers:{
      'retry-after':String(Math.ceil(remaining/1000)),
      'cache-control':'no-store','content-type':'text/plain; charset=utf-8',
    }});
    Object.defineProperties(response,{url:{value:url.href},redirected:{value:redirected}});
    return response;
  }
  async function routedFetch(input,init) {
    let request=new Request(input,init);
    let url=new URL(request.url), route;
    try{route=classify(url,hosts);}catch(e){counters.blocked++;log({event:'download_blocked',host:url.hostname});throw e;}
    if(route==='local'){counters.local++;return fetchImpl(request,{dispatcher:localDispatcher});}
    const redirectMode=request.redirect;
    let replayable=['GET','HEAD'].includes(request.method), body;
    // Only small, explicitly read-only form bodies supplied by callers qualify for POST replay.
    // Never read/tee arbitrary Request streams merely to guess whether replay is safe.
    const suppliedBody=init?.body;
    // Launcher inventory endpoints use a POST form even though they are reads.
    // Only the exact production-project form is replayable; arbitrary launcher
    // POSTs, query parameters and extended bodies retain the single-attempt rule.
    if(request.method==='POST' && YUP_MASTER_HOSTS.has(url.hostname) &&
      YUP_READ_PATHS.has(url.pathname) && !url.search &&
      (typeof suppliedBody==='string' || suppliedBody instanceof URLSearchParams) &&
      String(suppliedBody)==='proj=warthunder' &&
      request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')){
      replayable=true;body='proj=warthunder';
    }
    if(request.method==='POST' && url.hostname==='market-proxy.gaijin.net' && url.pathname==='/web' &&
      (typeof suppliedBody==='string' || suppliedBody instanceof URLSearchParams)){
      const candidate=String(suppliedBody);
      const params=new URLSearchParams(candidate);
      if(candidate.length<=65536 && params.getAll('action').length===1 && READ_ACTIONS.has(params.get('action')) &&
        request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')){
        replayable=true;body=candidate;
      }
    }
    if(request.method==='POST' && url.href==='https://warthunder.com/en/api/replay' &&
      typeof suppliedBody==='string' && suppliedBody.length<=65536 &&
      request.headers.get('content-type')?.startsWith('application/json')){
      try{
        const query=JSON.parse(suppliedBody);
        if(query && !Array.isArray(query) && typeof query==='object' &&
          Object.keys(query).every(key=>REPLAY_FIELDS.has(key)) &&
          query.gameType==='randomBattle' && Array.isArray(query.gameMode) &&
          query.gameMode.every(mode=>['arcade','realistic','simulation'].includes(mode)) &&
          Number.isInteger(query.page) && query.page>=1 && Number.isInteger(query.limit) && query.limit>=1){
          replayable=true;body=suppliedBody;
        }
      }catch{} // Invalid/unknown JSON remains a single, non-replayed request.
    }
    let redirected=false;
    for(let hop=0;hop<=20;hop++){
      request.signal.throwIfAborted();
      url=new URL(request.url);
      // A source redirect may never enter loopback/account services, even though direct local callers may.
      if(classify(url,hosts)!=='source')throw Error('REDIRECT_DESTINATION_DENIED');
      const limited=cooldownResponse(url,redirected,request.method);
      if(limited)return limited;
      const state=circuits.get(url.hostname);
      const skipPrimary=replayable && state && now()<state.until;
      const attempt=async(dispatcher,primary)=>{
        const controller=new AbortController();
        const signal=AbortSignal.any([request.signal,controller.signal]);
        const timer=setTimeout(()=>controller.abort(new DOMException('Download headers timeout','TimeoutError')),primary?attemptTimeoutMs:20000);
        const options={dispatcher,redirect:'manual',signal};
        if(body!==undefined)options.body=body;
        // GET/HEAD and the approved form are repeatable; other streams are consumed exactly once.
        let response;
        try{response=await fetchImpl(request,options);}finally{clearTimeout(timer);}
        if(response.status===429){
          counters.rateLimited++;
          const fallbackMs=Number.isFinite(rateLimitCooldownMs)&&rateLimitCooldownMs>0?rateLimitCooldownMs:DEFAULT_RATE_LIMIT_MS;
          const until=Math.max(rateLimits.get(url.hostname)||0,
            retryAfterDeadline(response.headers.get('retry-after'),now(),fallbackMs));
          rateLimits.set(url.hostname,until);
          try{onRateLimit(url.hostname,until);}catch{
            log({event:'download_rate_limit_store_error',operation:'callback'});
          }
          log({event:'download_rate_limited',host:url.hostname,until});
        }
        log({event:'download_response',host:url.hostname,route:primary?'primary':'fallback',status:response.status});
        return response;
      };
      let response;
      let responsePrimary=false;
      if(!skipPrimary){
        counters.primary++;
        try {
          response=await attempt(primaryDispatcher,true);responsePrimary=true;
          // A public-profile access challenge must not be retried from a different egress.
          const profileDenied=response.status===403 && url.hostname==='warthunder.com' && /^\/zh\/community\/userinfo\/?$/.test(url.pathname);
          if(replayable && !profileDenied && (RETRY.has(response.status)||response.status>=500)){
            await response.body?.cancel();response=undefined;responsePrimary=false;throw Error('PRIMARY_STATUS');
          }
          if(state){circuits.delete(url.hostname);counters.recovered++;}
        }catch(error){
          if(request.signal.aborted)throw request.signal.reason;
          if(!replayable)throw error;
          counters.primaryFailures++;circuits.set(url.hostname,{until:now()+cooldownMs});
          log({event:'download_primary_failed',host:url.hostname});
        }
      }
      if(!response){
        request.signal.throwIfAborted();
        // A concurrent request may have received 429 while the primary failed.
        const limited=cooldownResponse(url,redirected,request.method);
        if(limited)return limited;
        counters.fallback++;response=await attempt(directDispatcher,false);
      }
      if(!REDIRECT.has(response.status)||!response.headers.has('location')||redirectMode==='manual'){
        if(redirected)Object.defineProperty(response,'redirected',{value:true,configurable:true});
        if(response.body){
          const source=response.body.getReader();
          const stream=new ReadableStream({
            async pull(controller){
              try{
                const part=await source.read();
                if(part.done){controller.close();return;}
                counters[responsePrimary?'bytesPrimary':'bytesFallback']+=part.value.byteLength;
                controller.enqueue(part.value);
              }catch(error){
                counters.bodyErrors++;
                if(responsePrimary && response.status!==429 && !request.signal.aborted)circuits.set(url.hostname,{until:now()+cooldownMs});
                log({event:'download_body_failed',host:url.hostname,route:responsePrimary?'primary':'fallback'});
                controller.error(error);
              }
            },
            cancel(reason){return source.cancel(reason);},
          });
          const wrapped=new Response(stream,{status:response.status,statusText:response.statusText,headers:response.headers});
          for(const key of ['url','type','redirected'])Object.defineProperty(wrapped,key,{value:response[key],configurable:true});
          return wrapped;
        }
        return response;
      }
      if(redirectMode==='error'){await response.body?.cancel();throw TypeError('fetch failed: redirect');}
      if(hop===20){await response.body?.cancel();throw TypeError('fetch failed: redirect count');}
      let next;
      try{next=new URL(response.headers.get('location'),url);if(classify(next,hosts)!=='source')throw Error('REDIRECT_DESTINATION_DENIED');}
      catch(error){await response.body?.cancel();throw error;}
      const headers=new Headers(request.headers);
      if(next.origin!==url.origin)for(const key of ['authorization','proxy-authorization','cookie','cookie2'])headers.delete(key);
      let method=request.method;
      if((response.status===303 && method!=='GET' && method!=='HEAD') ||
         ((response.status===301||response.status===302)&&method==='POST')){
        method='GET';body=undefined;replayable=true;
        for(const key of ['content-type','content-length','content-encoding','content-language','content-location'])headers.delete(key);
      }else if(!replayable && request.body){await response.body?.cancel();throw TypeError('Cannot redirect a streaming request body');}
      await response.body?.cancel();
      request=new Request(next,{method,headers,body,signal:request.signal,redirect:redirectMode,
        credentials:request.credentials,cache:request.cache,referrerPolicy:request.referrerPolicy,integrity:request.integrity});
      redirected=true;
    }
  }
  return {fetch:routedFetch,counters,circuits,rateLimits};
}

