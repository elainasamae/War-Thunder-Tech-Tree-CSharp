import { test } from 'node:test';
import assert from 'node:assert/strict';
import { battleMetadata } from '../src/replays/battle-metadata';
import type { ResultBlock } from '../src/replays/results-blk';

const block = (
  name: string,
  fields: Record<string, string | number | boolean> = {},
  children: ResultBlock[] = [],
): ResultBlock => ({ name, fields: new Map(Object.entries(fields)), children });
const fixture = (otherRank: number | undefined = 36, unit = 'jp_tkx_prot') =>
  block('', {}, [
    block('matchingInfo', {}, [
      block('100', { mrank: 33 }, [block('crafts_info', {}, [block('array0', { name: unit })])]),
      block('200', otherRank === undefined ? {} : { mrank: otherRank }),
    ]),
    block('player', { userId: '100', team: 1 }),
    block('player', { userId: '200', team: 2 }),
  ]);
test('room weight uses both teams and replay ranks; nation follows the player vehicle tree', () => {
  assert.deepEqual(battleMetadata(fixture(), '100'), {
    roomBattleRating: 13,
    playerCountries: ['japan'],
  });
  assert.equal(battleMetadata(fixture(35), '100').roomBattleRating, 12.7);
  assert.equal(battleMetadata(fixture(34), '100').roomBattleRating, 12.3);
  assert.deepEqual(battleMetadata(fixture(36, 'p-47d_luftwaffe'), '100').playerCountries, [
    'germany',
  ]);
  assert.deepEqual(battleMetadata(fixture(36, 'jp_leopard_2ri'), '100').playerCountries, ['japan']);
  assert.deepEqual(battleMetadata(fixture(36, 'us_m1a2_sep_abrams'), '100').playerCountries, [
    'usa',
  ]);
});
test('incomplete/invalid room ranks and unknown vehicle nations remain unavailable', () => {
  for (const invalid of [undefined, -1, 2.5, 999, NaN]) {
    const root = fixture();
    root.children[0].children[1].fields.set('mrank', invalid as number);
    assert.equal(battleMetadata(root, '100').roomBattleRating, null);
  }
  assert.deepEqual(battleMetadata(fixture(36, 'unknown_new_vehicle'), '100').playerCountries, []);
  const root = fixture();
  root.children[0].children.pop();
  assert.equal(battleMetadata(root, '100').roomBattleRating, null);
  assert.deepEqual(battleMetadata(block(''), '100'), {
    roomBattleRating: null,
    playerCountries: [],
  });
});
const emptySlot = () => block('player', { userId: '-1', name: '', team: 0, kills: 0, score: 0 });
test('reserved AI pilots do not require queue ranks; unknown humans still do', () => {
  const root = fixture(40);
  root.children.push(block('player', { userId: '-10', name: 'coop/Bot317', team: 1, deaths: 1 }));
  assert.equal(battleMetadata(root, '100').roomBattleRating, 14.3);
  for (const changes of [{ userId: '300' }, { name: 'unknown' }, { userId: '-1' }, { team: 0 }]) {
    const other = fixture(40);
    other.children.push(
      block('player', { userId: '-10', name: 'coop/Bot317', team: 1, deaths: 1, ...changes }),
    );
    assert.equal(battleMetadata(other, '100').roomBattleRating, null);
  }
});
const inactive = (uid: string) =>
  block('player', {
    userId: uid,
    name: 'observer',
    team: 1,
    ...Object.fromEntries(
      [
        'kills',
        'groundKills',
        'humanKills',
        'navalKills',
        'teamKills',
        'aiKills',
        'aiGroundKills',
        'aiNavalKills',
        'assists',
        'deaths',
        'captureZone',
        'damageZone',
        'score',
      ].map((k) => [k, 0]),
    ),
  });
const crafts = (rank: number, unused = false) =>
  block('crafts_info', {}, [
    block('array0', { name: 'uk_challenger_2e', mrank: rank, rankUnused: unused }),
  ]);
test('unused scoreboard slots and zero-stat observers do not erase the room maximum', () => {
  const root = fixture();
  root.children.push(emptySlot(), emptySlot(), inactive('300'));
  assert.equal(battleMetadata(root, '100').roomBattleRating, 13);
  root.children.at(-1)!.fields.set('score', 1);
  assert.equal(battleMetadata(root, '100').roomBattleRating, null);
});
test('missing player summaries use recorded contributing vehicle ranks, preserving confirmed maxima', () => {
  const root = fixture();
  root.children[0].children[1].fields.delete('mrank');
  root.children[0].children[1].children.push(crafts(35));
  root.children[0].children[0].fields.set('mrank', 36);
  assert.deepEqual(battleMetadata(root, '100'), {
    roomBattleRating: 13,
    playerCountries: ['japan'],
  });
  root.children[0].children[0].fields.set('mrank', 33);
  assert.deepEqual(battleMetadata(root, '100'), {
    roomBattleRating: 12.7,
    roomBattleRatingEstimated: true,
    playerCountries: ['japan'],
  });
  // An unused backup vehicle must not inflate the queue's matching weight.
  root.children[0].children[1].children[0].children.push(
    block('array1', {
      name: 'unused',
      mrank: 99,
      rankUnused: true,
    }),
  );
  assert.equal(battleMetadata(root, '100').roomBattleRating, 12.7);
});
test('recorded summary ranks take precedence over lineup ranks and queued players are retained', () => {
  const root = fixture(33);
  root.children[0].children[1].children.push(crafts(36));
  assert.equal(battleMetadata(root, '100').roomBattleRating, 12);
  root.children[0].children.push(block('300', { mrank: 39 }));
  assert.equal(battleMetadata(root, '100').roomBattleRating, 14);
});
test('incomplete, invalid or ambiguous lineup ranks remain unavailable rather than guessed', () => {
  for (const issue of [
    'missing_flag',
    'invalid_rank',
    'unused_only',
    'duplicate_record',
    'invalid_summary',
  ]) {
    const root = fixture();
    root.children[0].children[1].fields.delete('mrank');
    const record = root.children[0].children[1];
    record.children.push(crafts(35));
    const craft = record.children[0].children[0];
    if (issue === 'missing_flag') craft.fields.delete('rankUnused');
    if (issue === 'invalid_rank') craft.fields.set('mrank', -1);
    if (issue === 'unused_only') craft.fields.set('rankUnused', true);
    if (issue === 'duplicate_record') root.children[0].children.push(block('200', { mrank: 36 }));
    if (issue === 'invalid_summary') record.fields.set('mrank', -1);
    assert.equal(battleMetadata(root, '100').roomBattleRating, null, issue);
  }
});

test('only vehicles actually taken into battle count as used, with their names', () => {
  const root = block('', {}, [
    block('matchingInfo', {}, [
      block('100', { mrank: 33 }, [
        block('crafts_info', {}, [
          block('array0', { name: 'jp_tkx_prot', rankUnused: false }),
          block('array1', { name: 'us_m1a2_sep_abrams', rankUnused: true }),
        ]),
      ]),
      block('200', { mrank: 36 }),
    ]),
    block('player', { userId: '100', team: 1 }),
    block('player', { userId: '200', team: 2 }),
  ]);
  const used = battleMetadata(root, '100').usedVehicles!;
  assert.deepEqual(used.map((v) => v.id), ['jp_tkx_prot']);
  assert.ok(used[0].name);
  // Without the flag the lineup cannot tell which were used: nothing is claimed.
  assert.equal(battleMetadata(fixture(), '100').usedVehicles, undefined);
});
