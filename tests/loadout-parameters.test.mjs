import test from 'node:test';
import assert from 'node:assert/strict';
import {projectileParameters,projectileGuidance,rowProjectile,applyParameters,battleZoneDamage,flightParameters,loadoutFacts,fixedMissile} from '../tools/update-loadout-parameters.mjs';
import {releaseLimitsForWeapon} from '../tools/loadout-release-limits.mjs';
const explosives={explosiveTypes:{comp_h6:{strengthEquivalent:1.35,brisanceEquivalent:1.35}}};
const bomb={mass:289.72,caliber:0.273,explosiveMass:87.1,explosiveType:'comp_h6',guidanceType:'laser',timeLife:500,guidance:{inertialNavigation:true,lockOnAfterLaunch:true,laserSeeker:{rangeMax:4876.8}}};
const file='aces.vromfs.bin_u/gamedata/weapons/bombguns/bomb.blkx';
const doc={bombGun:true,bomb};
const makeModel=()=>({WeaponSlots:{WeaponSlot:[{index:10,tier:5,WeaponPreset:[{name:'four',Weapon:{blk:'gamedata/weapons/bombguns/bomb.blk',bullets:4,machLimit:1.01}}]}]}});
const makeRow=()=>({name:'4 × GBU-62 LJDAM-ER guided bomb',weight:'1158.88 kg',available_slots:[6],parameters:[],game_options:[{slot:10,display_slot:6,option:'four'}]});

test('ejection and default racks share only matching facts, never another missile',async()=>{
 const model=makeModel(),row=makeRow();
 model.WeaponSlots.WeaponSlot[0].WeaponPreset.push({name:'other',Weapon:{blk:'gamedata/weapons/rocketguns/other.blk'}});
 row.game_options.push({slot:10,display_slot:6,option:'other'});
 const missile={bulletType:'aam',bulletName:'fr_mica_ir',mass:112,caliber:0.16,hasProximityFuse:true,
   proximityFuse:{timeOut:1.8,radius:12},guidanceType:'optical',guidance:{opticalSeeker:{rangeBand0:12000,rangeBand1:6765}},loadFactorMax:50};
 const variant={...missile,machMax:3};
 const read=async f=>({rocketGun:true,rocket:f===file?missile:variant});
 const facts=await loadoutFacts(model,row,read);
 assert.equal(facts.files.length,2);
 const values=Object.fromEntries(facts.parameters.map(p=>[p.label,p.value]));
 assert.equal(values['近炸引信解保时间'],'1.8 s');
 assert.equal(values['近炸半径'],'12 m');
 assert.equal(values['近炸引信解保距离'],undefined);
 assert.equal(values['Maximum speed'],undefined);
 assert.equal(values['Maximum overload'],'50 G');
 assert.equal(values['Lock range in all-aspect'],'6.765 km');
 variant.bulletName='other';
 assert.equal(await loadoutFacts(model,row,read),null);
});
test('arming distance is independent of fuse radius, contact delay and release speed',()=>{
 const p={hasProximityFuse:true,proximityFuse:{armDistance:200},fuseDelayDist:0.4,machMax:2};
 assert.deepEqual(flightParameters(p).map(x=>x.value),[true,'200 m','2 M']);
 assert.deepEqual(flightParameters({...p,hasProximityFuse:false}).map(x=>x.value),['2 M']);
});
test('fixed missiles require an exact aircraft preset, tier counts and unambiguous file',()=>{
 const w={blk:'gamedata/weapons/rocketguns/sample.blk',tier:[{amountPerTier:2},{amountPerTier:2}]};
 const m={weapon_presets:{preset:{weaponConfig:{Weapon:w}}}};
 const r={name:'4 × Sample missiles',preset_names:['Setup 1']};
 const l=new Map([['weapons/sample',{en:'Sample missiles'}]]);
 assert.equal(fixedMissile(m,r,l),w.blk);
 assert.equal(fixedMissile(m,{...r,name:'3 × Sample missiles'},l),null);
 assert.equal(fixedMissile(m,r,new Map()),null);
 assert.deepEqual(flightParameters({guidanceType:'saclos',guidance:{lineOfSightAutopilot:{},beaconBand:5}},4),[{label:'IRCCM',value:true}]);
});
test('dispensers count all emitters without borrowing an individual projectile',async()=>{
 const m=makeModel(),w={trigger:'countermeasures',blk:'gamedata/weapons/rocketguns/cm.blk',bullets:80};
 m.WeaponSlots.WeaponSlot[0].WeaponPreset[0].Weapon=[w,w];
 const facts=await loadoutFacts(m,makeRow(),async()=>({bullets:90,bullet:{mass:0.1}}));
 assert.equal(facts.scope,'equipment');
 assert.deepEqual(facts.parameters,[{label:'干扰弹数量',value:'160'}]);
});

test('battle-zone damage uses exact single-store references and omits ambiguous counts',()=>{
 const model=makeModel(),row=makeRow(),costs={bombguns_bomb:{weaponDamage:2464}};
 assert.equal(battleZoneDamage(model,row,costs),null);
 model.WeaponSlots.WeaponSlot[0].WeaponPreset[0].Weapon.bullets=1;
 assert.equal(battleZoneDamage(model,row,costs),2464);
 assert.equal(battleZoneDamage(model,row,{}),null);
 assert.equal(battleZoneDamage(model,{},costs),null);
});
test('GBU-62 values are per projectile, with TNT from the pinned game coefficient',()=>{
 const p=projectileParameters(bomb,explosives);
 assert.deepEqual(p,[{label:'Projectile Mass',value:'289.72 kg'},{label:'Caliber',value:'273 mm'},{label:'Explosive Mass',value:'87.1 kg'},{label:'Explosive Type',value:'comp_h6'},{label:'TNT equivalent',value:'117.585 kg'},{label:'Guidance',value:'Laser + IOG'},{label:'惯性导航',value:true},{label:'发射后锁定',value:true},{label:'Missile guidance time',value:'500 s'},{label:'激光导引头捕获距离',value:'4.8768 km'}]);
 assert.ok(!p.some(p=>['Launch range','Maximum speed'].includes(p.label)));
});
test('unknown, sentinel and absent fields do not invent numeric values or TNT',()=>{
 assert.deepEqual(projectileParameters({mass:-1,caliber:NaN,explosiveMass:0,guidanceType:'unknown',guidance:{laserSeeker:{rangeMax:-1}}},explosives),[]);
 assert.ok(!projectileParameters({...bomb,explosiveType:'unknown'},explosives).some(p=>p.label==='TNT equivalent'));
 assert.ok(!projectileParameters({...bomb,guidanceType:'tv'},explosives).some(p=>p.label==='激光导引头捕获距离'));
});
test('exact slot/preset references resolve the actual projectile, not its label',async()=>{
 const row=makeRow(),result=await rowProjectile(makeModel(),row,async path=>{assert.equal(path,file);return doc;});
 assert.equal(result.file,file);assert.deepEqual(result.projectile,bomb);assert.equal(row.weight,'1158.88 kg');
 assert.deepEqual(releaseLimitsForWeapon(makeModel(),row),{6:{mach:1.01,presets:['four']}});
});
test('missing exact references abort rather than using a similar label',async()=>{
 const row=makeRow();row.game_options[0].option='not-present';await assert.rejects(rowProjectile(makeModel(),row,async()=>doc),/Missing exact game preset/);
});
test('different projectiles across rows or mixed stores stay unmerged',async()=>{
 const model=makeModel();model.WeaponSlots.WeaponSlot[0].WeaponPreset.push({name:'other',Weapon:{blk:'gamedata/weapons/bombguns/other.blk'}});
 const row=makeRow();row.game_options.push({slot:10,display_slot:6,option:'other'});
 assert.equal(await rowProjectile(model,row,async()=>doc),null);
 model.WeaponSlots.WeaponSlot[0].WeaponPreset[0].Weapon=[{blk:'gamedata/weapons/bombguns/bomb.blk'},{blk:'gamedata/weapons/bombguns/other.blk'}];
 assert.equal(await rowProjectile(model,makeRow(),async()=>doc),null);
});
test('containers and fuel tanks retain projectile identity and do not multiply parameters',async()=>{
 const model=makeModel();model.WeaponSlots.WeaponSlot[0].WeaponPreset[0].Weapon=[{blk:'gamedata/weapons/containers/rack.blk',bullets:4},{blk:'gamedata/weapons/fueltanks/tank.blk',trigger:'fuel tanks'}];
 const result=await rowProjectile(model,makeRow(),async path=>path.includes('/containers/')?{container:true,blk:'gamedata/weapons/bombguns/bomb.blk',bullets:4,mass:42}:doc);
 assert.equal(result.file,file);assert.equal(result.projectile.mass,289.72);
});
test('multiple projectile definitions, guns and rows without exact provenance are not guessed',async()=>{
 assert.equal(await rowProjectile(makeModel(),{},async()=>doc),null);
 assert.equal(await rowProjectile(makeModel(),makeRow(),async()=>({bombGun:true,bomb,rocket:{mass:50,caliber:0.1}})),null);
 const m=makeModel();m.WeaponSlots.WeaponSlot[0].WeaponPreset[0].Weapon.trigger='cannon';assert.equal(await rowProjectile(m,makeRow(),async()=>doc),null);
});
test('current game parameters override Wiki and refresh idempotently',()=>{
 const row={parameters:[{label:'Explosive Type',value:'Composition H6'}],weight:'1158.88 kg'};
 const p=projectileParameters(bomb,explosives),source={commit:'test',scope:'per_projectile'};
 applyParameters(row,p,source);assert.equal(row.parameters.find(x=>x.label==='Explosive Type').value,'comp_h6');
 assert.equal(row.game_parameter_source.wiki_fallback[0].value,'Composition H6');
 const once=JSON.stringify(row);applyParameters(row,p,source);assert.equal(JSON.stringify(row),once);
 applyParameters(row,projectileParameters({...bomb,mass:300},explosives),source);
 assert.equal(row.parameters.find(x=>x.label==='Projectile Mass').value,'300 kg');assert.equal(row.weight,'1158.88 kg');
});
test('current game evidence overrides later manual changes',()=>{
 const row={parameters:[]};applyParameters(row,projectileParameters(bomb,explosives),{});
 row.parameters.find(p=>p.label==='Caliber').value='verified manual';
 applyParameters(row,projectileParameters(bomb,explosives),{});assert.equal(row.parameters.find(p=>p.label==='Caliber').value,'273 mm');
});


test('unsupported evidence removes only unchanged generated parameters',()=>{
 const row={parameters:[{label:'Explosive Type',value:'Wiki value'}]};
 applyParameters(row,projectileParameters(bomb,explosives),{commit:'old'});
 row.parameters.find(p=>p.label==='Caliber').value='manual';
 applyParameters(row,[],{});
 assert.deepEqual(row.parameters,[{label:'Explosive Type',value:'Wiki value'},{label:'Caliber',value:'manual'}]);
 assert.equal(row.game_parameter_source,undefined);
});
test('mixed game snapshots are rejected at dataset, vehicle and row scope',async()=>{
 const {assertLoadoutSnapshot}=await import('../tools/update-loadout-parameters.mjs');
 for(const data of [
  {game_loadout_grid_source:{commit:'old'},vehicles:{}},
  {vehicles:{a:{loadout_commit:'old'}}},
  {vehicles:{a:{weapons:[{game_options:[{}],loadout_commit:'old'}]}}},
 ])assert.throws(()=>assertLoadoutSnapshot(data,'new'),/Mismatched loadout/);
 assert.doesNotThrow(()=>assertLoadoutSnapshot({vehicles:{a:{loadout_commit:'new',weapons:[]}}},'new'));
});
test('localized explosives and GNSS follow explicit game flags',()=>{
 const p=projectileParameters({...bomb,guidance:{...bomb.guidance,inertialNavigationDriftSpeed:0}},explosives,new Map([['explosiveType/comp_h6',{zh:'H6 炸药'}]]));
 assert.equal(p.find(x=>x.label==='Explosive Type').value,'H6 炸药');
 assert.equal(p.find(x=>x.label==='卫星导航').value,true);
 assert.ok(!projectileParameters(bomb,explosives).some(x=>x.label==='卫星导航'));
});


test('MITL is added only for an actual shellFpv guidance channel',()=>{
 const withMitl={...bomb,fpvModeSettings:{hasFPVMode:true},guidance:{designationSourceType:['camera','shellFpv']}};
 assert.equal(projectileParameters(withMitl,explosives).find(p=>p.label==='Man-in-the-loop').value,true);
 assert.ok(!projectileParameters(bomb,explosives).some(p=>p.label==='Man-in-the-loop'));
 assert.ok(!projectileParameters({...withMitl,fpvModeSettings:undefined},explosives).some(p=>p.label==='Man-in-the-loop'));
});

test('LMUR variants distinguish infrared, inertial/GNSS and the optional player camera without inventing DL',()=>{
 const lmur={guidanceType:'optical',guidance:{opticalSeeker:{targetSignatureType:'infraRed'},inertialNavigation:true,inertialNavigationDriftSpeed:0}};
 assert.equal(projectileGuidance(lmur),'IR + IOG + GNSS');
 assert.equal(projectileGuidance({...lmur,fpvModeSettings:{hasFPVMode:true}}),'IR + IOG + GNSS + MITL');
 assert.equal(projectileGuidance({...lmur,guidance:{...lmur.guidance,inertialGuidance:{datalink:{}}}}),'IR + IOG + GNSS + DL');
 assert.equal(projectileGuidance({...lmur,guidance:{...lmur.guidance,inertialNavigationDriftSpeed:0.5}}),'IR + IOG');
});

test('optical signature, radar subtype defaults and native seeker precedence match the game',()=>{
 assert.equal(projectileGuidance({guidanceType:'optical',guidance:{opticalSeeker:{targetSignatureType:'optic'}}}),'电视制导');
 assert.equal(projectileGuidance({guidanceType:'optical',guidance:{opticalFlowSeeker:{}}}),'红外制导');
 assert.equal(projectileGuidance({guidanceType:'optical'}),'光电制导');
 assert.equal(projectileGuidance({guidanceType:'radar',guidance:{radarSeeker:{}}}),'半主动雷达制导（SARH）');
 assert.equal(projectileGuidance({guidanceType:'radar',guidance:{radarSeeker:{active:true,semiActive:false}}}),'主动雷达制导（ARH）');
 assert.equal(projectileGuidance({guidanceType:'optical',guidance:{opticalSeeker:{},radarSeeker:{active:false}}}),'被动雷达制导（PRH）');
});

test('navigation and links require the native enabling flags, and operated aiming retains priority',()=>{
 assert.equal(projectileGuidance({guidanceType:'sns'}),'卫星导航');
 assert.equal(projectileGuidance({guidanceType:'ir',guidance:{inertialGuidance:{gnss:true,datalink:{}}}}),'红外制导');
 assert.equal(projectileGuidance({guidanceType:'ir',guidance:{inertialNavigation:true,inertialGuidance:{inertialNavigationDriftSpeed:0}}}),'IR + IOG + GNSS');
 assert.equal(projectileGuidance({guidanceType:'unknown',guidance:{inertialNavigation:true}}),null);
 assert.equal(projectileGuidance({operated:true,autoAiming:true,isBeamRider:true,guidance:{inertialNavigation:true}}),'驾束制导');
});
