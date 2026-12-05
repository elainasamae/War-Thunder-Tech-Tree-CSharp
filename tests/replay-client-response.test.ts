import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readReplayResponse } from '../src/replays/client-response';
test('replay client rejects gateway HTML with a Chinese timeout message instead of parsing it', async () => {
  await assert.rejects(
    readReplayResponse(
      new Response('<html>Gateway Time-out</html>', {
        status: 504,
        headers: { 'Content-Type': 'text/html' },
      }),
    ),
    /读取回放超时/,
  );
  await assert.rejects(
    readReplayResponse(
      new Response('<html>Bad Gateway</html>', {
        status: 502,
        headers: { 'Content-Type': 'text/html' },
      }),
    ),
    /服务暂时不可用/,
  );
});
test('replay client preserves structured authorization and busy errors', async () => {
  for (const [status, message] of [
    [503, '官网登录态已过期'],
    [429, '正在读取回放事件'],
  ] as const)
    await assert.rejects(
      readReplayResponse(Response.json({ error: message }, { status })),
      (e: Error) => e.message === message,
    );
  assert.deepEqual(await readReplayResponse(Response.json({ items: [] })), { items: [] });
});
test('empty, malformed, null and array JSON cannot pass as successful replay data', async () => {
  for (const body of ['', '<html>error</html>', 'null', '[]'])
    await assert.rejects(
      readReplayResponse(new Response(body, { headers: { 'Content-Type': 'application/json' } })),
      /无效数据/,
    );
});
test('Safari DOMException SyntaxError is normalized while aborts remain cancellable', async () => {
  const response = Response.json({});
  response.json = async () => {
    throw new DOMException('The string did not match the expected pattern.', 'SyntaxError');
  };
  await assert.rejects(readReplayResponse(response), /无效数据/);
  response.json = async () => {
    throw new DOMException('aborted', 'AbortError');
  };
  await assert.rejects(readReplayResponse(response), (e: Error) => e.name === 'AbortError');
});
