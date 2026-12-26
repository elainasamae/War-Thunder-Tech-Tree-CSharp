import test from 'node:test';
import assert from 'node:assert/strict';
import {projectileParameters,projectileGuidance,rowProjectile,applyParameters,battleZoneDamage,flightParameters,wikiOnlyParameters,loadoutFacts,presetStores,fixedStores} from '../tools/update-loadout-parameters.mjs';
import {exactProjectiles} from '../tools/loadout-seeker-ranges.mjs';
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
 assert.equal(values.Aspect,'All-aspects');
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
test('preset rows read the store with their exact game name among the aircraft\'s own presets',async()=>{
 const m={weapon_presets:{preset:[{name:'bombs',blk:'gamedata/flightmodels/weaponpresets/one.blk'}]}};
 const documents={'aces.vromfs.bin_u/gamedata/flightmodels/weaponpresets/one.blkx':{Weapon:[{trigger:'bombs',blk:'gamedata/Weapons/bombguns/sample'},
   {trigger:'bombs',blk:'gamedata/weapons/bombguns/other.blk'},{trigger:'cannon',blk:'gamedata/weapons/cannon.blk'},{trigger:'bombs',blk:'gamedata/weapons/bombguns/gone.blk'}]},
  'aces.vromfs.bin_u/gamedata/weapons/bombguns/sample.blkx':{bombGun:true,bomb:{mass:[27.26,26.7],caliber:0.2,explosiveMass:5,explosiveType:'comp_h6',fuseDelayDist:12}},
  'aces.vromfs.bin_u/gamedata/weapons/bombguns/other.blkx':{bombGun:true,bomb:{mass:9,caliber:0.1}}};
 const read=async f=>{if(!documents[f])throw Error('HTTP 404: '+f);return documents[f];};
 const stores=await presetStores(m,read),l=new Map([['weapons/sample',{en:'Sample bomb'}],['weapons/other',{en:'Other bomb'}]]);
 assert.equal(stores.size,2);
 const r={name:'4 × Sample bomb',preset_names:['Setup 1'],parameters:[{label:'Projectile Mass',value:'60 lbs'},{label:'Fuze Delay',value:'11 m'}]};
 assert.deepEqual([...fixedStores(stores,r,l).keys()],['aces.vromfs.bin_u/gamedata/weapons/bombguns/sample.blkx']);
 assert.equal(fixedStores(stores,{...r,name:'4 × Unknown bomb'},l),null);
 assert.equal(fixedStores(stores,{...r,game_options:[{}]},l),null);
 const facts=await loadoutFacts(m,r,read,explosives,l,4,stores);
 // A repeated scalar is an array in the BLK JSON: the game reads the first.
 assert.equal(facts.parameters.find(p=>p.label==='Projectile Mass').value,'27.26 kg');
 assert.equal(facts.parameters.find(p=>p.label==='TNT equivalent').value,'6.75 kg');
 assert.deepEqual(facts.wikiOnly,[{label:'Fuze Delay',value:'12 m'}]);
});
test('the card follows the game: Mach limit, else maxSpeed, endSpeed only without them; look-down and aspect',()=>{
 const values=p=>Object.fromEntries(flightParameters(p).map(x=>[x.label,x.value]));
 assert.equal(values({maxSpeed:701,endSpeed:2000})['Maximum speed'],'701 m/s');
 assert.equal(values({endSpeed:[2000,0]})['Maximum speed'],'2,000 m/s');
 assert.equal(values({maxSpeed:701,machMax:1.75})['Maximum speed'],'1.75 M');
 const r73={bulletType:'aam',guidanceType:'optical',rangeMax:30000,loadFactorMax:60,machMax:2.5,guidance:{opticalSeeker:{rangeBand0:11000,rangeBand1:3400}}};
 assert.deepEqual(['Maximum overload','Launch range','Aspect','Lock range in rear-aspect','Lock range in all-aspect'].map(k=>values(r73)[k]),['60 G','30 km','All-aspects','11 km','3.4 km']);
 assert.equal(values({...r73,guidance:{opticalSeeker:{rangeBand0:4000,rangeBand1:600}}}).Aspect,'Rear-aspect');
 const radar=seeker=>values({bulletType:'aam',guidanceType:'radar',guidance:{radarSeeker:{band:8,receiver:{range:25000,antenna:{sideLobesSensitivity:-25}},...seeker}}});
 assert.equal(radar({dopplerSpeed:{presents:true}})['Shoot down'],'Front-aspect');
 assert.equal(radar({dopplerSpeed:{presents:false},groundClutter:false})['Shoot down'],'All-aspects');
 assert.equal(radar({dopplerSpeed:{presents:false}})['Shoot down'],undefined);
 assert.equal(radar({})['Shoot down'],undefined);
 assert.deepEqual([radar({})['Lock range'],radar({}).Band],['25 km','I（8–10 GHz）']);
 assert.deepEqual(wikiOnlyParameters({fuseDelay:0.08,fuseDelayDist:12,explodeTreshold:0.00001,operatedDist:8000}).map(x=>x.value),['0.08 s','0 mm','8 km']);
});
test('current game values replace the Wiki card and the Wiki value stays recoverable',()=>{
 const row={parameters:[{label:'Maximum overload',value:'40 G'},{label:'Shoot down',value:'All-aspects'}]};
 applyParameters(row,[{label:'Maximum overload',value:'60 G'}],{commit:'c',file:'f'});
 assert.deepEqual(row.parameters,[{label:'Shoot down',value:'All-aspects'},{label:'Maximum overload',value:'60 G'}]);
 assert.deepEqual(row.game_parameter_source.wiki_fallback,[{label:'Maximum overload',value:'40 G'}]);
});
test('later steps find a row\'s projectiles by its recorded files, shared blocks included',async()=>{
 const index={commit:'c',entries:[{file:'w/a.blkx',path:['rocket'],detailUrl:'/datamine/ammunition/c/aaa.json',usedBy:[{id:'aaa-0',file:'w/a.blkx',path:['rocket']},{id:'bbb-0',file:'w/b.blkx',path:['rocket']}]}]};
 const read=[],exact=exactProjectiles(index,async url=>{read.push(url);return {rocket:{mass:1}};});
 const source={scope:'per_projectile',commit:'c',file:'w/b.blkx'};
 assert.deepEqual(await exact({game_parameter_source:source}),[{file:'w/b.blkx',projectile:{mass:1}}]);
 assert.deepEqual(read,['/datamine/ammunition/c/bbb.json']);
 for(const other of [undefined,{...source,commit:'old'},{...source,file:'w/none.blkx'},{...source,scope:'equipment'}])assert.equal(await exact({game_parameter_source:other}),null);
});
test('command-guided missiles with another beacon band resist jammers',()=>{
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
