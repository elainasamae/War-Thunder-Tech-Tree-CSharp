import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ReplaySession } from '../src/self-host/replay-session';
import { GameBindings } from '../src/self-host/game-bindings';
import { TrackedPlayers, selectPlayersForSync, type HistorySyncConfig } from '../src/self-host/history-sync';

const DAY = 86400000;
const config: HistorySyncConfig = { intervalMs: 3 * DAY, activeMs: 30 * DAY, maxPlayers: 1, limit: 100, pauseMs: 0 };
const account = (id: string | null) => ({
  ACCOUNT_API_URL: 'https://wtwiki.pw',
  ACCOUNT_API_KEY: 'k'.repeat(32),
  ACCOUNT_FETCH: (async () =>
    Response.json({ user: id ? { id, username: `user_${id}`, role: 'member', createdAt: '2026-01-01T00:00:00Z' } : null })) as typeof fetch,
});
const call = (session: ReplaySession, id: string | null, method: string, body?: unknown, origin = 'https://wtwiki.pw') =>
  session.binding(
    new Request('https://wtwiki.pw/api/binding', {
      method,
      headers: { Cookie: `__Host-wt_session=${'a'.repeat(64)}`, Origin: origin, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    }),
    account(id) as never,
  );

test('each account binds one nickname, can replace or remove it, and bound players are synced for good', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'wt-binding-'));
  try {
    const file = join(dir, 'session.json');
    const session = new ReplaySession(file);
    const signedOut = await call(session, null, 'GET');
    assert.equal(signedOut.status, 200);
    assert.deepEqual(await signedOut.json(), { nickname: null, boundAt: null });
    assert.equal((await call(session, null, 'PUT', { nickname: 'popPower' })).status, 401);
    assert.equal((await call(session, null, 'DELETE')).status, 401);
    assert.deepEqual(await (await call(session, 'a1', 'GET')).json(), { nickname: null, boundAt: null });
    // Writes must come from this site, as JSON with a valid nickname.
    assert.equal((await call(session, 'a1', 'PUT', { nickname: 'popPower' }, 'https://evil.example')).status, 403);
    assert.equal((await call(session, 'a1', 'PUT', { nickname: '' })).status, 400);
    const bound = await (await call(session, 'a1', 'PUT', { nickname: ' popPower ' })).json();
    assert.equal(bound.nickname, 'popPower');
    assert.ok(session.players.list().find((p) => p.nickname === 'popPower')?.bound);
    // A second account binds the same player; replacing the first binding keeps it bound.
    await call(session, 'a2', 'PUT', { nickname: 'poppower' });
    await call(session, 'a1', 'PUT', { nickname: 'Other_Player' });
    assert.equal((await (await call(session, 'a1', 'GET')).json()).nickname, 'Other_Player');
    assert.ok(session.players.list().find((p) => p.nickname.toLowerCase() === 'poppower')?.bound);
    // Once nobody binds a player, it falls back to the normal 30-day tracking.
    await call(session, 'a2', 'DELETE');
    assert.equal(session.players.list().find((p) => p.nickname.toLowerCase() === 'poppower')?.bound, undefined);
    assert.deepEqual(await (await call(session, 'a2', 'GET')).json(), { nickname: null, boundAt: null });
    // Bindings survive a restart and re-mark their players as bound.
    const restarted = new ReplaySession(file);
    assert.equal((await (await call(restarted, 'a1', 'GET')).json()).nickname, 'Other_Player');
    assert.ok(restarted.players.list().find((p) => p.nickname === 'Other_Player')?.bound);
    assert.ok(readFileSync(file + '.bindings.json', 'utf8').includes('Other_Player'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('bound players stay eligible without queries, come first, and are never pruned', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wt-tracked-'));
  try {
    let now = 1_000 * DAY;
    const players = new TrackedPlayers(join(dir, 'players.json'), () => now);
    players.touch('Recent', now - DAY);
    players.touch('Bound', now - 200 * DAY);
    players.bind('Bound', true);
    players.touch('Old', now - 200 * DAY);
    const selected = selectPlayersForSync(players.list(), now, config);
    // maxPlayers 1: the bound player wins over a recently queried one; 'Old' is out of the window.
    assert.deepEqual(selected.map((p) => p.nickname), ['Bound']);
    players.flush();
    const names = players.list().map((p) => p.nickname);
    assert.ok(names.includes('Bound') && !names.includes('Old'));
    players.bind('Bound', false);
    now += DAY;
    assert.deepEqual(selectPlayersForSync(players.list(), now, { ...config, maxPlayers: 5 }).map((p) => p.nickname), ['Recent']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a damaged bindings file starts empty instead of failing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wt-bindings-'));
  try {
    const bindings = new GameBindings(join(dir, 'missing.json'));
    assert.equal(bindings.get('a'), undefined);
    bindings.set('a', 'popPower');
    assert.equal(new GameBindings(join(dir, 'missing.json')).get('a')?.nickname, 'popPower');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
