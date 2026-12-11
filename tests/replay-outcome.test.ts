import { test } from 'node:test';
import assert from 'node:assert/strict';
import { battleOutcome, outcomeFromState, outcomeState } from '../src/replays/outcome';

function packet(payload: number[]) {
  const body = [4, 0, 0x10, 0x27, 0, 0, ...payload];
  return Buffer.from([body.length | 128, ...body]);
}
const end = packet([2, 88, 0x5d, 0xf0]);
// Independently encoded wide field 3 with 16-bit tickets, reflection object type 15.
function tickets(team: number, count: number, field = 3, kind = 15) {
  const oid = (kind << 11) | team;
  return packet([
    2,
    88,
    0x2d,
    0xf0,
    0,
    1,
    0,
    10,
    0,
    oid & 255,
    oid >> 8,
    7,
    0,
    1,
    0x20,
    count & 255,
    count >> 8,
    field << 6,
    0x60,
  ]);
}
test('victory and defeat belong to the queried team, not the generic server result', () => {
  const stream = Buffer.concat([tickets(1, 13804), tickets(2, 0), end]);
  assert.equal(battleOutcome(stream, 1), 'victory');
  assert.equal(battleOutcome(stream, 2), 'defeat');
  const reverse = Buffer.concat([tickets(1, 0), tickets(2, 8000), end]);
  assert.equal(battleOutcome(reverse, 1), 'defeat');
  assert.equal(battleOutcome(reverse, 2), 'victory');
});
test('latest tickets replace earlier depletion and irrelevant objects cannot decide the outcome', () => {
  const stream = Buffer.concat([
    tickets(1, 0),
    tickets(2, 10),
    tickets(1, 100),
    tickets(2, 0),
    tickets(1, 0, 2),
    tickets(1, 0, 3, 14),
    tickets(0, 0),
    end,
  ]);
  assert.equal(battleOutcome(stream, 1), 'victory');
});
test('unfinished, ambiguous, missing or spectator results are not fabricated', () => {
  for (const stream of [
    Buffer.concat([tickets(1, 100), tickets(2, 0)]),
    Buffer.concat([tickets(1, 100), end]),
    Buffer.concat([tickets(1, 0), tickets(2, 0)]),
    Buffer.concat([tickets(1, 100), tickets(2, 200), end]),
    end,
  ])
    assert.equal(battleOutcome(stream, 1), 'unknown');
  assert.equal(battleOutcome(Buffer.concat([tickets(1, 100), tickets(2, 0), end]), 0), 'unknown');
  assert.throws(() => battleOutcome(Buffer.from([0xff, 0]), 1));
});

test('a validated completed double-zero ending displays defeat for either team', () => {
  const stream = Buffer.concat([tickets(1, 0), tickets(2, 0), end]);
  assert.equal(battleOutcome(stream, 1), 'defeat');
  assert.equal(battleOutcome(stream, 2), 'defeat');
  assert.equal(battleOutcome(stream, 0), 'unknown');
  assert.equal(battleOutcome(Buffer.concat([tickets(1, 0), end]), 1), 'unknown');
});

test('a verified deadline permits unequal positive tickets, but never early endings or ties', () => {
  const state = {
    tickets: new Map([
      [1, 5988],
      [2, 2404],
    ]),
    finished: true,
    finishedAtMs: 1511854,
  };
  assert.equal(outcomeFromState(state, 1, 1500000), 'victory');
  assert.equal(outcomeFromState(state, 2, 1500000), 'defeat');
  assert.equal(outcomeFromState(state, 1), 'unknown');
  assert.equal(outcomeFromState({ ...state, finishedAtMs: 1499999 }, 1, 1500000), 'unknown');
  assert.equal(outcomeFromState({ ...state, finished: false }, 1, 1500000), 'unknown');
  assert.equal(
    outcomeFromState(
      {
        ...state,
        tickets: new Map([
          [1, 2404],
          [2, 2404],
        ]),
      },
      1,
      1500000,
    ),
    'unknown',
  );
  for (const invalid of [0, -1, Infinity, NaN, 1500000.5, 86400001])
    assert.equal(outcomeFromState(state, 1, invalid), 'unknown');
  const timedEnd = Buffer.from(end);
  timedEnd.writeUInt32LE(1511854, 3);
  assert.equal(outcomeState(timedEnd).finishedAtMs, 1511854);
});
