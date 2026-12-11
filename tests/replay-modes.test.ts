import { test } from 'node:test';
import assert from 'node:assert/strict';
import { queryFromParams, queryModeLabels } from '../src/replays/core';
import { createReplayHandler } from '../src/replays/server';

test('specific replay modes send difficulty and vehicle class to the official paginated query', async () => {
  for (const mode of Object.keys(queryModeLabels)) {
    assert.equal(queryFromParams(new URLSearchParams({nickname:'popPower',mode})).mode,mode);
    const payloads: Record<string, unknown>[] = [];
    const fetcher = (async (url, init) => {
      if (String(url).endsWith('/api/replay')) {
        payloads.push(JSON.parse(String(init?.body)));
        return Response.json({limit:10,items:[]});
      }
      return new Response('authenticated');
    }) as typeof fetch;
    const response = await createReplayHandler(fetcher)(new Request('https://example.test/api/replays?'+new URLSearchParams({nickname:'popPower',mode})),{WARTHUNDER_LOGIN_COOKIE:'fixture=only'});
    assert.equal(response.status,200);
    const [type,difficulty] = mode.split('_');
    assert.equal(payloads[0].techType,difficulty ? type : 'all');
    assert.deepEqual(payloads[0].gameMode,mode === 'all' ? ['arcade','realistic','simulation'] : [difficulty || type]);
  }
  assert.throws(()=>queryFromParams(new URLSearchParams('nickname=x&mode=tank_invalid')));
  assert.throws(()=>queryFromParams(new URLSearchParams('nickname=x&mode=ship_simulation')));
});
