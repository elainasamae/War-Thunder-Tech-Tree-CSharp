import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { createReplayHandler } from '../src/replays/server';
import { handleBlacklist } from '../src/uid/server';
import { localBlacklistDatabase } from './local-blacklist-db';
import { handleAccounts, type AccountEnv } from '../src/accounts/server';

// Local preview only. Production reads the Sites secret binding in the Worker.
function localCookie() {
  if (process.env.WARTHUNDER_LOGIN_COOKIE) return process.env.WARTHUNDER_LOGIN_COOKIE;
  try {
    return readFileSync('artifacts/replays/gaijin-cookie.txt', 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .join('; ')
      .replace(/^Cookie:\s*/i, '');
  } catch {
    return '';
  }
}
export function replayPreview(): Plugin {
  const handle = createReplayHandler();
  async function middleware(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    if (
      url.pathname !== '/api/replays' &&
      !url.pathname.startsWith('/api/uid/') &&
      !url.pathname.startsWith('/api/accounts/')
    )
      return next();
    try {
      const headers = new Headers();
      for (const [name, value] of Object.entries(req.headers))
        if (value) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
      let body: string | undefined;
      if (!['GET', 'HEAD'].includes(req.method || 'GET')) {
        const chunks: Buffer[] = [];
        let length = 0;
        for await (const chunk of req) {
          const buffer = Buffer.from(chunk);
          length += buffer.length;
          if (length > 8000) {
            res.statusCode = 413;
            res.end('提交内容过长');
            return;
          }
          chunks.push(buffer);
        }
        body = Buffer.concat(chunks).toString('utf8');
      }
      const request = new Request(url, { method: req.method, headers, body });
      let accountEnv: AccountEnv = {
        ACCOUNT_API_URL: process.env.ACCOUNT_API_URL,
        ACCOUNT_API_KEY: process.env.ACCOUNT_API_KEY,
      };
      try {
        accountEnv = {
          ...accountEnv,
          ...JSON.parse(readFileSync('artifacts/accounts/preview.json', 'utf8')),
        };
      } catch {
        /* Optional local settings. */
      }
      const response = url.pathname.startsWith('/api/accounts/')
        ? await handleAccounts(request, accountEnv)
        : url.pathname.startsWith('/api/uid/')
          ? await handleBlacklist(request, {
              DB: localBlacklistDatabase(),
              ...accountEnv,
            })
          : await handle(request, { WARTHUNDER_LOGIN_COOKIE: localCookie() });
      res.statusCode = response.status;
      response.headers.forEach((value, key) => res.setHeader(key, value));
      res.end(await response.text());
    } catch {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: '回放查询暂时不可用，请稍后重试。' }));
    }
  }
  return {
    name: 'replay-preview',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
