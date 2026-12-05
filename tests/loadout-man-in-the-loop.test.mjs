import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { manInTheLoop, updateManInTheLoop } from '../tools/update-loadout-man-in-the-loop.mjs';

const index = JSON.parse(readFileSync('Data/datamine/ammunition/index.json', 'utf8'));
const byFile = (name) => index.entries.find((e) => e.file.endsWith(`/${name}.blkx`));
const block = (entry) => {
  let node = JSON.parse(readFileSync(`Data${entry.detailUrl}`, 'utf8'));
  for (const key of entry.path) node = node?.[key];
  return node;
};

test('the data-link Walleye and GBU-15 are man in the loop, the plain Walleye and Paveway are not', () => {
  assert.equal(manInTheLoop(block(byFile('us_agm_62a_2_erdl'))), true);
  assert.equal(manInTheLoop(block(byFile('us_2000lb_gbu_15v1'))), true);
  assert.equal(manInTheLoop(block(byFile('us_agm_62a'))), false);
  assert.equal(manInTheLoop(block(byFile('fr_mk13'))), false);
});

test('loadout weapons are marked by name, once, next to their guidance', async () => {
  const root = mkdtempSync(join(tmpdir(), 'wt-mitl-'));
  try {
    const entries = ['us_agm_62a_2_erdl', 'us_agm_62a'].map(byFile);
    mkdirSync(join(root, 'datamine/ammunition'), { recursive: true });
    writeFileSync(join(root, 'datamine/ammunition/index.json'), JSON.stringify({ ...index, entries }));
    for (const e of entries) {
      mkdirSync(join(root, e.detailUrl, '..'), { recursive: true });
      cpSync(`Data${e.detailUrl}`, join(root, e.detailUrl));
    }
    const weapon = (name) => ({ name, parameters: [{ label: 'Caliber', value: '1' }, { label: 'Guidance', value: 'TV' }] });
    writeFileSync(join(root, 'aircraft-loadouts.json'), JSON.stringify({
      vehicles: { a: { weapons: [weapon('AGM-62A Walleye II ER/DL guided bomb'), weapon('AGM-62A Walleye I guided bomb')] } },
    }));
    for (let i = 0; i < 2; i++) assert.deepEqual(await updateManInTheLoop(root), { repository: index.repository, commit: index.commit, vehicles: 1, weapons: 1 });
    const [dl, plain] = JSON.parse(readFileSync(join(root, 'aircraft-loadouts.json'), 'utf8')).vehicles.a.weapons;
    assert.equal(dl.man_in_the_loop, true);
    assert.deepEqual(dl.parameters.map((p) => p.label), ['Caliber', 'Guidance', 'Man-in-the-loop']);
    assert.equal(plain.man_in_the_loop, undefined);
    assert.equal(plain.parameters.length, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});


test('shared shellFpv targeting does not enable MITL without a player-camera flag',()=>{
 assert.equal(manInTheLoop({guidance:{opticalSeeker:{designationSourceType:['camera','shellFpv']}}}),false);
 assert.equal(manInTheLoop({fpvModeSettings:{hasFPVMode:false},guidance:{designationSourceType:'shellFpv'}}),false);
 assert.equal(manInTheLoop({fpvModeSettings:{hasFPVMode:true}}),true);
});

test('nightly MITL overlay respects current exact projectile evidence and clears stale flags',async()=>{
 const root=mkdtempSync(join(tmpdir(),'wt-mitl-exact-'));
 try{
  mkdirSync(join(root,'datamine/ammunition'),{recursive:true});
  writeFileSync(join(root,'datamine/ammunition/index.json'),JSON.stringify({repository:'test',commit:'current',entries:[]}));
  const row=(enabled,commit='current')=>({name:'same variant label',man_in_the_loop:true,parameters:[{label:'Man-in-the-loop',value:true}],game_parameter_source:{commit,man_in_the_loop:enabled,parameters:[{label:'Man-in-the-loop',value:true}]}});
  writeFileSync(join(root,'aircraft-loadouts.json'),JSON.stringify({vehicles:{a:{weapons:[row(true),row(false),row(true,'old')]}}}));
  await updateManInTheLoop(root);
  const rows=JSON.parse(readFileSync(join(root,'aircraft-loadouts.json'))).vehicles.a.weapons;
  assert.equal(rows[0].man_in_the_loop,true);
  for(const r of rows.slice(1)){assert.equal(r.man_in_the_loop,undefined);assert.ok(!r.parameters.some(p=>p.label==='Man-in-the-loop'));}
 }finally{rmSync(root,{recursive:true,force:true});}
});

