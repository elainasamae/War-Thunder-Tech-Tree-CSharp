import { createServer } from 'node:http';
import { connectDatabase } from './db.mjs';
import { createAccountApi } from './app.mjs';
const pool = connectDatabase();
const api = createAccountApi(pool, process.env.ACCOUNT_API_KEY);
const server = createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    let body = {},
      size = 0;
    const chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 8192) {
        res.statusCode = 413;
        res.end(JSON.stringify({ error: '提交内容过长。' }));
        return;
      }
      chunks.push(chunk);
    }
    if (size) {
      try {
        body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: '提交格式不正确。' }));
        return;
      }
    }
    const result = await api({
      method: req.method,
      path: url.pathname,
      query: url.searchParams,
      headers: req.headers,
      body,
    });
    res.statusCode = result.status;
    res.end(JSON.stringify(result.data));
  } catch {
    res.statusCode = 503;
    res.end(JSON.stringify({ error: '账号服务暂时不可用。' }));
  }
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(Number(process.env.PORT || 3107), process.env.HOST || '127.0.0.1', () =>
  console.log('Account service ready.'),
);
const cleanup = setInterval(() => {
  void pool.execute('DELETE FROM wt_sessions WHERE expires_at < UTC_TIMESTAMP(3)').catch(() => {});
}, 3600000);
cleanup.unref();
for (const signal of ['SIGTERM', 'SIGINT'])
  process.on(signal, () =>
    server.close(async () => {
      clearInterval(cleanup);
      await pool.end();
      process.exit(0);
    }),
  );
