import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
// @ts-expect-error Plain JavaScript site data tool.
import { bandText } from '../tools/radar-bands.mjs';
// @ts-expect-error Plain JavaScript site data tool.
import { seekerBands, updateSeekerBands } from '../tools/update-loadout-seeker-bands.mjs';

test('game band numbers are the NATO bands, runs joined and gaps kept', () => {
  assert.equal(bandText([4, 5, 6, 7, 8, 9]), 'E–J（2–20 GHz）');
  assert.equal(bandText([8]), 'I（8–10 GHz）');
  assert.equal(bandText([2, 3, 4, 10]), 'C–E、K（0.5–3、20–40 GHz）');
  assert.equal(bandText([13, -1]), null);
});

test('loadout weapons with a radar seeker get every band it takes, not only the wiki letter', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'seeker-bands-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const files = { arm: { rocket: { guidance: { radarSeeker: { band: [4, 5, 6, 7, 8, 9] } } } }, sarh: { rocket: { guidance: { radarSeeker: { band: 8 } } } }, other: { rocket: { guidance: { radarSeeker: { band: 9 } } } } };
  mkdirSync(join(root, 'datamine', 'ammunition'), { recursive: true });
  for (const [name, body] of Object.entries(files)) writeFileSync(join(root, 'datamine', 'ammunition', `${name}.json`), JSON.stringify(body));
  const entry = (nameEn: string, file: string) => ({ nameEn, guidanceType: 'radar', detailUrl: `/datamine/ammunition/${file}.json`, path: [] });
  writeFileSync(join(root, 'datamine', 'ammunition', 'index.json'), JSON.stringify({
    repository: 'r', commit: 'c',
    entries: [entry('LD-10 anti-radiation missiles', 'arm'), entry('AIM-7F Sparrow air-to-air missiles', 'sarh'),
      // Two munitions of one name that disagree: the wiki's value stays.
      entry('Mixed missiles', 'sarh'), entry('Mixed missiles', 'other')],
  }));
  const weapon = (name: string, band?: string) => ({ name, parameters: [{ label: 'Guidance', value: 'x' }, ...(band ? [{ label: 'Band', value: band }] : [])] });
  writeFileSync(join(root, 'aircraft-loadouts.json'), JSON.stringify({ vehicles: { j10c: { weapons: [weapon('2 × LD-10 anti-radiation missiles', 'E'), weapon('AIM-7F Sparrow air-to-air missiles'), weapon('Mixed missiles', 'I')] } } }));
  assert.equal(seekerBands(files.arm.rocket), 'E–J（2–20 GHz）');
  assert.deepEqual(await updateSeekerBands(root), { repository: 'r', commit: 'c', vehicles: 1, weapons: 2 });
  const [arm, sarh, mixed] = JSON.parse(readFileSync(join(root, 'aircraft-loadouts.json'), 'utf8')).vehicles.j10c.weapons;
  assert.deepEqual(arm.parameters[1], { label: 'Band', value: 'E–J（2–20 GHz）' });
  assert.deepEqual(sarh.parameters[1], { label: 'Band', value: 'I（8–10 GHz）' });
  assert.deepEqual(mixed.parameters[1], { label: 'Band', value: 'I' });
});
