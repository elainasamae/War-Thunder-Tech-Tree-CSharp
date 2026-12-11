import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  confirmedDetails,
  parseConfirmedDetails,
  restoreConfirmedDetails,
} from '../src/replays/confirmed-details';
import { FileConfirmedReplayStore } from '../src/self-host/confirmed-replay-store';
import type { BattlePerformance } from '../src/replays/core';

const full: BattlePerformance = {
  status: 'available',
  replayId: '8278619900506066876',
  userId: '206671514',
  gameVersion: '2.59.0.44',
  kills: 0,
  airKills: 0,
  groundKills: 0,
  navalKills: 0,
  aiKills: 18,
  assists: 0,
  deaths: 2,
  score: 656,
  captures: 0,
  team: 1,
  teamRank: 10,
  teamPlayers: 10,
  outcome: 'victory',
  sortieVehicles: [{ id: 'fr_vab_santal', name: 'VAB/SANTAL' }],
  sortieVehiclesComplete: false,
};

test('failed optional details retain verified outcome and sorties while new score counters and progress remain current', () => {
  const prior = confirmedDetails(full)!;
  const next = {
    ...full,
    score: 777,
    aiKills: 19,
    outcome: 'unknown' as const,
    sortieVehicles: [],
    detailsPending: true,
  };
  const value = restoreConfirmedDetails(next, prior);
  assert.equal(value.status, 'available');
  if (value.status !== 'available') return;
  assert.equal(value.outcome, 'victory');
  assert.deepEqual(value.sortieVehicles, full.sortieVehicles);
  assert.equal(value.score, 777);
  assert.equal(value.aiKills, 19);
  assert.equal(value.detailsPending, true);
  const corrected = restoreConfirmedDetails(
    {
      ...next,
      outcome: 'defeat',
      outcomeReason: 'new validated ending',
      sortieVehicles: [{ id: 'other', name: 'another sortie' }],
    },
    prior,
  );
  if (corrected.status !== 'available') return;
  assert.equal(corrected.outcome, 'defeat');
  assert.equal(corrected.outcomeReason, 'new validated ending');
  assert.equal(corrected.sortieVehicles?.length, 2);
});

test('unverified results, different players, battles and game versions never inherit old metadata', () => {
  const prior = confirmedDetails(full)!;
  const unknown = { ...full, outcome: 'unknown' as const, sortieVehicles: [] };
  assert.equal(confirmedDetails(unknown), undefined);
  for (const change of [{ userId: '1' }, { replayId: '2' }, { gameVersion: 'other' }]) {
    const next = { ...unknown, ...change };
    assert.strictEqual(restoreConfirmedDetails(next, prior), next);
  }
  const unavailable: BattlePerformance = {
    status: 'unavailable',
    replayId: full.replayId,
    reason: 'bad identity',
  };
  assert.strictEqual(restoreConfirmedDetails(unavailable, prior), unavailable);
  assert.equal(parseConfirmedDetails({ ...prior, outcome: 'unknown' }), undefined);
  assert.equal(parseConfirmedDetails({ ...prior, userId: 1 }), undefined);
});

test('confirmed metadata survives a fresh server store, excludes scores and credentials, and expires after 30 days', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wt-confirmed-'));
  try {
    const file = join(dir, 'details.json');
    let clock = 1000000;
    const store = new FileConfirmedReplayStore(file, () => clock);
    store.set('owner:popPower:' + full.replayId, confirmedDetails(full)!);
    const text = readFileSync(file, 'utf8');
    assert.ok(!/score|Cookie|656/.test(text));
    const restarted = new FileConfirmedReplayStore(file, () => clock);
    assert.equal(restarted.get('owner:popPower:' + full.replayId)?.outcome, 'victory');
    assert.equal(restarted.get('another-owner:popPower:' + full.replayId), undefined);
    clock += 30 * 86400000 + 1;
    assert.equal(restarted.get('owner:popPower:' + full.replayId), undefined);
    assert.equal(
      new FileConfirmedReplayStore(file, () => clock).get('owner:popPower:' + full.replayId),
      undefined,
    );
    writeFileSync(file, '{bad json');
    assert.equal(new FileConfirmedReplayStore(file).get('x'), undefined);
    const diskFailure = new FileConfirmedReplayStore(join(file, 'invalid-subdirectory'));
    diskFailure.set('x', confirmedDetails(full)!);
    assert.equal(diskFailure.get('x')?.outcome, 'victory');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
