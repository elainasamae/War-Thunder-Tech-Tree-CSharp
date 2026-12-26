import { defineConfig, type Plugin, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { localizedPages } from './tools/localized-pages';

// Every folder in pages/ is the page at the same address: pages/tree/index.html is /tree/.
const pages = [
  '',
  'tree',
  'replays',
  'player',
  'winrates',
  'market',
  'missiles',
  'missiles/3d',
  'models',
  'paint',
  'map',
  'gamedata',
  'blacklist',
  'account',
  'feedback',
];
// Keep bookmarks to former page addresses, including the selected vehicle and fragment.
const movedPages: Record<string, string> = {
  '/t/': '/tree/',
  '/r/': '/replays/',
  '/p/': '/player/',
  '/m/': '/missiles/',
  '/m/3d/': '/missiles/3d/',
  '/s/': '/models/',
  '/penetration/': '/models/',
  '/d/': '/gamedata/',
  '/u/': '/blacklist/',
  '/a/': '/account/',
};
const forwardingPage = (to: string) => `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>页面已移动 | WTWIKI</title>
    <link rel="canonical" href="https://wtwikiapp.com${to}" />
    <script>location.replace('${to}' + location.search + location.hash);</script>
    <noscript><meta http-equiv="refresh" content="0; url=${to}" /></noscript>
  </head>
  <body>
    <p>页面已移动到 <a href="${to}">wtwikiapp.com${to}</a>。</p>
  </body>
</html>
`;

/** Match the production redirect in dev and preview. Static hosts use the forwarding HTML. */
function movedPagesPlugin(): Plugin[] {
  const redirectModels: import('vite').Connect.NextHandleFunction = (request, response, next) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const path = url.pathname.replace(/\/index\.html$/, '/').replace(/\/?$/, '/');
    if (movedPages[path] !== '/models/') return next();
    response.writeHead(301, { Location: '/models/' + url.search });
    response.end();
  };
  return [
    {
      name: 'moved-pages-dev',
      apply: 'serve',
      configurePreviewServer(server) {
        server.middlewares.use(redirectModels);
      },
      configureServer(server) {
        server.middlewares.use(redirectModels);
        server.middlewares.use((request, response, next) => {
          const url = new URL(request.url ?? '/', 'http://localhost');
          const target = movedPages[url.pathname.replace(/index\.html$/, '')];
          if (!target) return next();
          response.writeHead(302, { Location: target + url.search });
          response.end();
        });
      },
    },
    {
      name: 'moved-pages-build',
      apply: 'build',
      async closeBundle() {
        await Promise.all(
          Object.entries(movedPages).map(async ([from, to]) => {
            const dir = resolve('dist/client', `.${from}`);
            await mkdir(dir, { recursive: true });
            await writeFile(resolve(dir, 'index.html'), forwardingPage(to));
          }),
        );
      },
    },
  ];
}

// Serve pages/data locally and reuse the existing website's authenticated APIs.
// HTTP proxying preserves streaming responses without buffering all 100 cards.
const apiOrigin = 'https://wtwiki.pw';
function onlineApi(): ProxyOptions {
  return {
    target: apiOrigin,
    changeOrigin: true,
    timeout: 0,
    proxyTimeout: 0,
    configure(proxy) {
      proxy.on('proxyReq', (upstream, request) => {
        // Only rewrite same-origin loopback requests; retain foreign origins so
        // the website's normal CSRF checks reject them.
        try {
          const origin = new URL(request.headers.origin || '');
          if (
            origin.protocol === 'http:' &&
            ['127.0.0.1', 'localhost'].includes(origin.hostname) &&
            origin.host === request.headers.host
          )
            upstream.setHeader('Origin', apiOrigin);
        } catch {
          /* GET requests normally have no Origin header. */
        }
      });
    },
  };
}

/** Inline the tiny legacy-domain redirect script and version vehicle-names.css for immutable caching. */
function pageSpeedPlugin(): Plugin {
  const inlineRedirect = readFileSync(resolve('Data/legacy-redirect.js'), 'utf8')
    .replace(/^\s*\/\/.*$/gm, '')
    .trim();
  const fontCssHash = createHash('sha256')
    .update(readFileSync(resolve('Data/fonts/vehicle-names.css')))
    .digest('hex')
    .slice(0, 8);
  return {
    name: 'wtwiki-page-speed',
    apply: 'build',
    transformIndexHtml(html) {
      return html
        .replace(
          /<script src="\/legacy-redirect\.js"><\/script>/g,
          () => `<script>${inlineRedirect}</script>`,
        )
        .replace(
          /(href="\/fonts\/vehicle-names\.css)(")/g,
          `$1?v=${fontCssHash}$2`,
        );
    },
  };
}

export default defineConfig({
  // The pages are the root; their modules (/src/…), the data (Data/) and the output sit beside it.
  root: resolve('pages'),
  plugins: [
    react(),
    pageSpeedPlugin(),
    movedPagesPlugin(),
    {
      name: 'local-chat-widget',
      apply: 'serve',
      transformIndexHtml() {
        if (process.env.WTWIKI_LOCAL_CHAT !== '1') return [];
        return [{
          tag: 'script',
          attrs: {
            defer: true,
            src: 'http://127.0.0.1:11581/widget.js',
            'data-endpoint': 'http://127.0.0.1:11581/chat',
          },
          injectTo: 'body',
        }];
      },
    },
    localizedPages(),
    {
      name: 'copy-third-party-notices',
      apply: 'build',
      async closeBundle() {
        await Promise.all(
          ['LICENSE', 'THIRD_PARTY_NOTICES.md'].map((file) =>
            copyFile(resolve(file), resolve('dist/client', file)),
          ),
        );
      },
    },
  ],
  base: '/',
  resolve: {
    // The pages load their entry as /src/<page>/main.tsx.
    alias: [{ find: /^\/src\//, replacement: `${resolve('src').replaceAll('\\', '/')}/` }],
  },
  build: {
    outDir: resolve('dist/client'),
    emptyOutDir: true,
    rollupOptions: {
      input: Object.fromEntries(
        pages.map((page) => [page.replace('/', '-') || 'home', resolve('pages', page, 'index.html')]),
      ),
      output: {
        manualChunks(id) {
          if (id.replaceAll('\\', '/').includes('/node_modules/three/')) {
            return 'three-vendor';
          }
        },
      },
    },
  },
  // Reuse the native project's single source of data. Vite copies these files
  // to dist unchanged; they are fetched on demand, not bundled into JavaScript.
  publicDir: resolve('Data'),
  server: {
    host: '127.0.0.1',
    port: Number(process.env.WT_LOCAL_PORT || 5173),
    strictPort: true,
    proxy: { '/api/': onlineApi() },
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/artifacts/**'],
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    proxy: { '/api/': onlineApi() },
  },
});
