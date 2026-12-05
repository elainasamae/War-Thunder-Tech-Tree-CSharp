import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, writeFile, mkdir, mkdtemp, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {loadoutKey, displayName, supplementGrid, commonParameters, main} from '../tools/update-loadout-grid.mjs';
import {SITE_DATA,SCRIPTS} from '../tools/datamine-auto-update.mjs';
const commit='a'.repeat(40);
const option=(name,mass=100,id=name)=>({id,name:'1 × '+name,name_zh:'1 × '+name,stores:[{id,name,count:1}],mass_kg:mass,weight_complete:true,icon_url:'/weapon-icons/test.png'});
const custom={unit_id:'test',commit,source:'https://example.test/model',slots:[
 {id:1,tier:2,options:[option('Known'),option('New')]},
 {id:2,tier:1,options:[option('Middle')]},
 {id:3,tier:0,options:[option('Known'),option('New')]},
]};
const previous={slot_count:3,fetch_status:'OK',user_note:'keep',weapons:[
 {name:'Known',weight:'100 kg',available_slots:[1,3],parameters:[{label:'Guidance',value:'IR'}]},
 {name:'Middle',available_slots:[2],parameters:[]},
]};
test('successful outdated Wiki grids gain current game options and preserve original rows',()=>{
 const r=supplementGrid(previous,custom);
 assert.equal(r.added.length,1);assert.deepEqual(r.added[0].available_slots,[1,3]);
 assert.equal(r.added[0].loadout_commit,commit);assert.equal(r.vehicle.user_note,'keep');
 assert.deepEqual(r.vehicle.weapons.filter(w=>!w.game_loadout_supplement),previous.weapons);
 assert.deepEqual(supplementGrid(r.vehicle,custom).vehicle,r.vehicle);
});
test('same-label stores aggregate counts, including distinct left/right source identifiers',()=>{
 const o={stores:[{id:'left',name:'HVAR rockets',count:1},{id:'right',name:'HVAR rockets',count:1}]};
 assert.equal(displayName(o),'2 × HVAR rockets');assert.equal(loadoutKey('1 × R-77'),loadoutKey('R-77'));
 assert.equal(loadoutKey('4 × Type 130-2 rockets'),loadoutKey('4 × Type 130-1 rockets'));
 assert.equal(loadoutKey('Paveway II (Mk.18) 1000 lb guided bomb'),loadoutKey('Paveway II guided bomb'));
});
test('same-name same-mass variants merge without duplicate rows and keep source references',()=>{
 const c=structuredClone(custom);c.slots[2].options[1].stores[0].id='new_default';
 const r=supplementGrid(previous,c);assert.equal(r.added.length,1);assert.equal(r.added[0].game_options.length,2);
});
test('different-mass variants cannot hide ambiguous column assignments',()=>{
 const c=structuredClone(custom);c.slots[2].options[1].mass_kg=120;
 assert.equal(supplementGrid(previous,c).skipped,'ambiguous_slot_mapping');
});
test('explicit asymmetric known rows resolve reversed compact tier mappings',()=>{
 const c={...custom,slots:[
  {id:10,tier:4,options:[option('Known')]},{id:20,tier:6,options:[option('Middle'),option('New')]}
 ]};
 const p={slot_count:2,weapons:[{name:'Known',available_slots:[2]},{name:'Middle',available_slots:[1]}]};
 const r=supplementGrid(p,c);assert.deepEqual(r.added[0].available_slots,[1]);
 assert.deepEqual(r.added[0].game_options,[{slot:20,option:'New',display_slot:1}]);
});
test('skipped, unsupported and removed options do not preserve stale generated rows',()=>{
 const old={...previous,loadout_supplement_commit:'old',weapons:[...previous.weapons,{name:'Old',game_loadout_supplement:true}]};
 const broken={...custom,slots:[{id:5,tier:8,options:[option('New')]}]};
 const r=supplementGrid(old,broken);assert.ok(r.skipped);assert.equal(r.vehicle.loadout_supplement_commit,undefined);
 assert.deepEqual(r.vehicle.weapons,previous.weapons);
 const fixed=supplementGrid({...old,mounting_type:'fixed_preset'},custom);
 assert.deepEqual(fixed.vehicle.weapons,previous.weapons);
});
test('fixed mounts, preset tables and existing complete game grids are not supplemented',()=>{
 for(const p of [{...previous,mounting_type:'fixed_preset'},{...previous,slot_count:0},{...previous,game_loadout_fallback:true}])
  assert.equal(supplementGrid(p,custom).added.length,0);
});
test('gun ammo quantities and countermeasure-only changed counts do not become new loadout rows',()=>{
 const c=structuredClone(custom);c.slots[0].options.push(option('20 mm cannon'),option('Large caliber countermeasures'));
 const r=supplementGrid(previous,c);assert.deepEqual(r.added.map(w=>w.name),['New']);
});
test('unknown mass stays unknown; conflicting or aircraft-specific parameters do not copy',()=>{
 const p=commonParameters({vehicles:{a:{weapons:[{name:'New',parameters:[{label:'Guidance',value:'IR'},{label:'Maximum speed',value:'2 M'},{label:'Launch aircraft speed',value:'900 km/h'}]}]},b:{weapons:[{name:'New',parameters:[{label:'Guidance',value:'IR'},{label:'Maximum speed',value:'3 M'}]}]}}});
 assert.deepEqual(p.get(loadoutKey('New')),[{label:'Guidance',value:'IR'}]);
 const c=structuredClone(custom);for(const s of c.slots)for(const o of s.options){o.weight_complete=false;o.mass_kg=null;}
 assert.equal(supplementGrid(previous,c,p).added[0].weight,null);
});
test('nightly synchronization follows custom options and precedes name/parameter overlays',()=>{
 const i=SITE_DATA.findIndex(s=>s.script==='update-loadout-grid.mjs');assert.ok(i>SITE_DATA.findIndex(s=>s.script==='update-custom-loadouts.mjs'));
 assert.ok(i<SITE_DATA.findIndex(s=>s.script==='update-loadout-names.mjs'));assert.ok(SCRIPTS.includes('update-loadout-grid.mjs'));
});
test('mismatched snapshots or missing source files fail atomically without modifying grid',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'wt-grid-'));
 try{
  await mkdir(join(dir,'datamine/vehicles'),{recursive:true});await mkdir(join(dir,'custom-loadouts'));
  const initial=JSON.stringify({vehicles:{test:previous}});await writeFile(join(dir,'aircraft-loadouts.json'),initial);
  await writeFile(join(dir,'datamine/vehicles/index.json'),JSON.stringify({commit,version:'test'}));
  await writeFile(join(dir,'custom-loadouts/index.json'),JSON.stringify({commit:'b'.repeat(40),vehicles:{}}));
  await assert.rejects(main({dataDirectory:dir}),/matching current/);
  await writeFile(join(dir,'custom-loadouts/index.json'),JSON.stringify({commit,vehicles:{test:{url:'/custom-loadouts/test.json'}}}));
  await assert.rejects(main({dataDirectory:dir}),/ENOENT/);assert.equal(await readFile(join(dir,'aircraft-loadouts.json'),'utf8'),initial);
 }finally{await rm(dir,{recursive:true,force:true});}
});

import {releaseLimitsForWeapon} from '../tools/loadout-release-limits.mjs';
test('supplemented table launch limits follow exact source slot/options instead of display column',()=>{
 const model={WeaponSlots:{WeaponSlot:[{index:20,WeaponPreset:[{name:'new',iconType:'bomb',Weapon:{blk:'new',machLimit:1.2}},{name:'other',iconType:'bomb',Weapon:{blk:'other',machLimit:0.8}}]}]}};
 const weapon={icon_url:'/bomb.png',available_slots:[1],game_options:[{slot:20,option:'new',display_slot:1}]};
 assert.deepEqual(releaseLimitsForWeapon(model,weapon),{1:{mach:1.2,presets:['new']}});
 assert.deepEqual(releaseLimitsForWeapon(model,{...weapon,game_options:[{slot:20,option:'missing',display_slot:1}]}),{});
});

import {synchronizeGameGrid} from '../tools/update-loadout-grid.mjs';
const limits={max_mass_kg:1000,max_left_mass_kg:500,max_right_mass_kg:500,max_imbalance_kg:100};
const canonicalCustom={...custom,slot_count:13,limits,slots:[
 {id:20,tier:9,options:[option('Known'),option('New')]},
 {id:30,tier:3,options:[option('Known'),option('New')]},
]};
const sourceModel={WeaponSlots:{weaponsSlotCount:13,WeaponSlot:canonicalCustom.slots.map(s=>({index:s.id,tier:s.tier,WeaponPreset:s.options.map(o=>({name:o.id,Weapon:{blk:'test',machLimit:1.25}}))}))}};
test('canonical game grid retains empty columns and ascending explicit tier positions',()=>{
 const r=synchronizeGameGrid(previous,canonicalCustom,sourceModel);
 assert.equal(r.slot_count,13);assert.deepEqual(r.weapons[0].available_slots,[4,10]);
 assert.deepEqual(r.weapons[0].game_options.map(o=>[o.slot,o.display_slot]),[[20,10],[30,4]]);
 assert.equal(r.maximum_load,'1000 kg');assert.equal(r.maximum_imbalance,'100 kg');assert.equal(r.game_loadout_grid,true);
 assert.equal(r.weapons.length,2);assert.equal(r.weapons[0].release_limit_by_slot[4].mach,1.25);
});
test('canonical grid validates model identity, tier, column count and each selectable option',()=>{
 for(const bad of [
  {...sourceModel,WeaponSlots:{...sourceModel.WeaponSlots,weaponsSlotCount:7}},
  {...sourceModel,WeaponSlots:{...sourceModel.WeaponSlots,WeaponSlot:[{index:20,tier:8}]}},
  {...sourceModel,WeaponSlots:{...sourceModel.WeaponSlots,WeaponSlot:sourceModel.WeaponSlots.WeaponSlot.map(s=>({...s,WeaponPreset:[]}))}}
 ])assert.throws(()=>synchronizeGameGrid(previous,canonicalCustom,bad),/mismatch|missing/);
});
test('canonical grid removes obsolete Wiki rows and source options deleted by a later snapshot',()=>{
 const r=synchronizeGameGrid({...previous,weapons:[...previous.weapons,{name:'Old removed'}]},canonicalCustom,sourceModel);
 assert.ok(!r.weapons.some(w=>w.name==='Old removed'));
 const c=structuredClone(canonicalCustom);for(const s of c.slots)s.options=s.options.filter(o=>o.name!=='1 × New');
 assert.deepEqual(synchronizeGameGrid(r,c,sourceModel).weapons.map(w=>w.name),['Known']);
});
test('gun ammunition is not displayed as hundreds of physical cannons',()=>{
 const c=structuredClone(canonicalCustom);const gun=option('23 mm Type 23-2K autocannon');gun.stores[0].count=240;gun.name='240 × 23 mm Type 23-2K autocannon';gun.mass_kg=41.76;
 c.slots[0].options=[gun];c.slots[1].options=[gun];
 const m={WeaponSlots:{weaponsSlotCount:13,WeaponSlot:c.slots.map(s=>({index:s.id,tier:s.tier,WeaponPreset:{name:gun.id}}))}};
 const r=synchronizeGameGrid(previous,c,m);assert.equal(r.weapons[0].name,'23 mm Type 23-2K autocannon');assert.equal(r.weapons[0].gun_ammunition[0].rounds,240);
 assert.equal(r.weapons[0].weight,'41.76 kg');assert.equal(r.weapons[0].parameters.at(-1).label,'弹药数量');
});
test('canonical same-name default variants merge by carried mass, but different masses remain separate',()=>{
 const c=structuredClone(canonicalCustom);c.slots[1].options[1].stores[0].id='default_variant';
 assert.equal(synchronizeGameGrid(previous,c,sourceModel).weapons.length,2);
 c.slots[1].options[1].mass_kg=120;assert.equal(synchronizeGameGrid(previous,c,sourceModel).weapons.length,3);
});
test('canonical rebuild preserves unambiguous weapon properties but never old slot restrictions',()=>{
 const p={...previous,weapons:[{name:'Known',battle_zone_damage:100,seeker_ranges:{lock_m:1000},man_in_the_loop:true,release_limit_by_slot:{1:{mach:9}}}]};
 const r=synchronizeGameGrid(p,canonicalCustom,sourceModel).weapons[0];assert.equal(r.battle_zone_damage,100);assert.equal(r.man_in_the_loop,true);
 assert.deepEqual(r.seeker_ranges,{lock_m:1000});assert.equal(r.release_limit_by_slot[1],undefined);assert.equal(r.release_limit_by_slot[4].mach,1.25);
});
test('unknown source mass and untranslated names remain explicitly unknown in a canonical grid',()=>{
 const c=structuredClone(canonicalCustom);for(const s of c.slots)for(const o of s.options){o.weight_complete=false;o.mass_kg=null;o.stores[0].untranslated=true;}
 const r=synchronizeGameGrid(previous,c,sourceModel);assert.equal(r.weapons[0].weight,null);assert.equal(r.weapons[0].untranslated,true);
});

test('generated projectile fields never become fake Wiki donors; manual changes remain',()=>{
 const source={parameters:[{label:'Guidance',value:'IR'},{label:'Firing range',value:'5 km'}]};
 const p=commonParameters({vehicles:{x:{weapons:[{name:'New',parameters:[{label:'Guidance',value:'IR'},{label:'Firing range',value:'6 km'}],game_parameter_source:source}]}}});
 assert.deepEqual(p.get(loadoutKey('New')),[{label:'Firing range',value:'6 km'}]);
});
test('same-snapshot canonical resync retains enriched parameter provenance and values',()=>{
 const first=synchronizeGameGrid(previous,canonicalCustom,sourceModel);
 first.weapons[0].parameters.push({label:'Guidance',value:'SARH'});
 first.weapons[0].game_parameter_source={commit,parameters:[{label:'Guidance',value:'SARH'}]};
 const second=synchronizeGameGrid(first,canonicalCustom,sourceModel,new Map());
 assert.deepEqual(second.weapons[0].parameters,first.weapons[0].parameters);assert.deepEqual(second.weapons[0].game_parameter_source,first.weapons[0].game_parameter_source);
});
