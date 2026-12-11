import { Agent, ProxyAgent } from 'undici';
import { publicLookup } from './policy.mjs';
import { fileURLToPath } from 'node:url';
import { createRoutedFetch, createRateLimitStore } from './routed-fetch.mjs';
const log=row=>console.log(JSON.stringify(row));
const cooldownStore=createRateLimitStore({
  filePath:process.env.WT_DOWNLOAD_RATE_LIMIT_FILE ||
    (process.platform==='linux'?'/var/lib/wt-site/download-routing-rate-limits.json':
      fileURLToPath(new URL('../../artifacts/download-routing/rate-limits.json',import.meta.url))),
  log,
});
const primaryDispatcher=new ProxyAgent({uri:'http://127.0.0.1:3121',connections:24,
  connect:{timeout:8000},headersTimeout:20000,bodyTimeout:60000});
const directDispatcher=new Agent({connections:24,connect:{timeout:8000,lookup:publicLookup},
  headersTimeout:20000,bodyTimeout:60000});
const localDispatcher=new Agent({connections:24,connect:{timeout:8000}});
// Public replay downloads probe beyond the last part. Undici 8.12 can emit
// an unhandled idle timeout on a cancelled HTTP/2 stream for those probes.
const replayOrigins = new Set(['https://wt-game-replays.warthunder.com', 'https://wt-replays-cdnnow.cdn.gaijin.net']);
function replayHttp1(dispatcher) {
  return {
    dispatch(options, handler) {
      const replay = options.path.endsWith('.wrpl') && replayOrigins.has(new URL(options.origin).origin);
      return dispatcher.dispatch(replay ? { ...options, allowH2: false } : options, handler);
    },
  };
}
const router=createRoutedFetch({primaryDispatcher:replayHttp1(primaryDispatcher),directDispatcher:replayHttp1(directDispatcher),localDispatcher,
  ...cooldownStore,log});
globalThis.fetch=router.fetch;
const timer=setInterval(()=>console.log(JSON.stringify({event:'download_routing_status',...router.counters})),60000);
timer.unref();
