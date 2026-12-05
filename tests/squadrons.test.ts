import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSquadronNames } from '../src/self-host/squadrons';

test('replay results get the full squadron name by tag; unknown tags get null', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'wt-squadrons-'));
  try {
    const file = join(dir, 'squadrons.json');
    writeFileSync(file, JSON.stringify({ squadrons: { '^WRTMD^': { name: 'Warrior Tigers', members: 87, rank: 412 } } }));
    const fill = createSquadronNames(file);
    const reply = (tag: string) =>
      new Response(JSON.stringify({ player: { nickname: 'x', squadron: { tag, name: null } }, items: [] }), {
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    const known = await (await fill(reply('^WRTMD^'))).json();
    assert.deepEqual(known.player.squadron, { tag: '^WRTMD^', name: 'Warrior Tigers', members: 87, rank: 412 });
    const unknown = await (await fill(reply('=NEW='))).json();
    assert.deepEqual(unknown.player.squadron, { tag: '=NEW=', name: null, members: null, rank: null });
    // Streams and errors pass through untouched.
    const stream = new Response('{"progress":1}\n', { headers: { 'Content-Type': 'application/x-ndjson' } });
    assert.equal(await (await fill(stream)).text(), '{"progress":1}\n');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
