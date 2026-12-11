import { createReplayHandler, type ReplayEnv } from './server';
import { createTrackHandler } from './replay-tracks';
import { handleBlacklist, type BlacklistEnv } from '../uid/server';
import { accountIdentity, handleAccounts } from '../accounts/server';

type Env = ReplayEnv &
  BlacklistEnv & {
    PUBLIC_REDIRECT_ORIGIN?: string;
    ASSETS: { fetch(request: Request): Promise<Response> };
  };
const replayQuery = createReplayHandler();
const trackQuery = createTrackHandler();
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (env.PUBLIC_REDIRECT_ORIGIN) {
      const target = new URL(env.PUBLIC_REDIRECT_ORIGIN);
      if (
        target.protocol === 'https:' &&
        !target.username &&
        !target.password &&
        target.origin !== new URL(request.url).origin
      ) {
        if (
          request.method === 'GET' &&
          /^\/(?:index\.html|(?:t|u|a|r|m|d)(?:\/3d)?\/?(?:index\.html)?)?$/.test(path)
        ) {
          const incoming = new URL(request.url);
          return new Response(null, {
            status: 302,
            headers: {
              Location: `${target.origin}${incoming.pathname}${incoming.search}`,
              'Cache-Control': 'no-store',
            },
          });
        }
        if (request.method === 'POST' && path === '/api/uid/blacklist')
          return Response.json(
            {
              error: `网站入口已迁移，请打开 ${target.origin}/blacklist/?manage=1 后提交；原填写内容已保留。`,
            },
            { status: 409 },
          );
      }
    }
    if (path === '/api/replays') return replayQuery(request, env);
    if (path === '/api/replays/track')
      return trackQuery(request, async () => (await accountIdentity(request, env))?.role === 'admin');
    if (path.startsWith('/api/accounts/')) return handleAccounts(request, env);
    if (path.startsWith('/api/uid/')) return handleBlacklist(request, env);
    if (path.startsWith('/api/') || path.startsWith('/server/') || path.startsWith('/.openai/'))
      return new Response('Not found', { status: 404 });
    const asset = await env.ASSETS.fetch(request);
    // The hosted bundle stores complete immutable JSON in compressed assets.
    if (asset.status === 404 && request.method === 'GET' &&
      /^\/datamine\/(?:ammunition|vehicles|era)\/[a-f0-9]{40}\/[a-f0-9]{24}\.json$/.test(path)) {
      const compressed = await env.ASSETS.fetch(new Request(new URL(path + '.gz', request.url), {headers:request.headers}));
      if (!compressed.ok) return asset;
      const bytes = new Uint8Array(await compressed.arrayBuffer());
      const headers = new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=31536000, immutable'});
      if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
        // Decode stored gzip before the hosting edge applies HTTP compression.
        const decoded = new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'));
        return new Response(decoded,{headers});
      }
      else { try { JSON.parse(new TextDecoder().decode(bytes)); } catch { return new Response('Data unavailable',{status:502}); } }
      return new Response(bytes,{headers});
    }
    return asset;
  },
};
