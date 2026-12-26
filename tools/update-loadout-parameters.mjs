// Per-projectile facts of the loadout rows from the game files, as the game's own weapon card derives them
// (gui scripts/weaponry/weaponryinfo.nut). They always win over the Wiki's card, whose values stayed as they
// were when the page was read (R-73 40 G, now 60; R-60 10 km, now 16). Rows with a slot grid match by exact
// WeaponSlot/preset references; the preset rows of older aircraft by the store's exact game name among that
// aircraft's own presets. A shared card can only show facts verified across all its mount variants.
import {readFile,writeFile,rename} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sourceReader,resolveWeapon,weaponPath} from './update-custom-loadouts.mjs';
import {projectileBlocks} from './datamine-ammunition.mjs';
import {manInTheLoop} from './update-loadout-man-in-the-loop.mjs';
import {weaponLocales} from './missile-catalog.mjs';
import {releaseLimitsForWeapon} from './loadout-release-limits.mjs';
import {seekerIrccm} from './update-ground-missile-irccm.mjs';
import {groundSeekerRanges} from './loadout-seeker-ranges.mjs';
import {seekerBands} from './update-loadout-seeker-bands.mjs';

const list=v=>v==null?[]:Array.isArray(v)?v:[v];
const positive=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
const number=n=>String(Number(n.toFixed(6)));
// BLK JSON gives a repeated scalar as an array; the game reads the first ("timeLife": [750, 200]).
const first=v=>Array.isArray(v)?v[0]:v;
const SCALARS=['mass','caliber','explosiveMass','timeLife','machMax','maxSpeed','endSpeed','rangeMax','loadFactorMax','operatedDist','fuseDelay','fuseDelayDist','explodeTreshold'];
const scalar=p=>SCALARS.some(k=>Array.isArray(p[k]))?{...p,...Object.fromEntries(SCALARS.filter(k=>k in p).map(k=>[k,first(p[k])]))}:p;
const json=async p=>JSON.parse(await readFile(p,'utf8'));
const repository='gszabi99/War-Thunder-Datamine';
const sourceUrl=(commit,file)=>`https://github.com/${repository}/blob/${commit}/${file}`;
const guidanceNames={laser:'激光制导',sns:'卫星导航',ir:'红外制导',radar:'雷达制导',optical:'光电制导',tv:'电视制导',saclos:'半自动视线指令制导'};

/** Native weaponryInfo.nut: resolve the seeker before appending navigation,
 * data-link and FPV channels. optical is an internal family, not the UI seeker. */
export function projectileGuidance(p={}) {
  // For operated weapons the client tooltip gives manual/semi-automatic aiming
  // precedence over the seeker string, including its additional channels.
  if(p.operated===true)return p.autoAiming===true
    ? (p.isBeamRider===true?'驾束制导':'半自动视线指令制导') : '手动视线指令制导';
  const g=p.guidance??{};
  const codes={laser:'Laser',sns:'GNSS',ir:'IR',radar:'雷达',optical:'光电',tv:'TV',saclos:'SACLOS',mclos:'MCLOS',beamRiding:'驾束'};
  let code=codes[p.guidanceType];
  if(g.lineOfSightAutopilot!=null&&g.beamRider===true)code='驾束';
  const optical=g.opticalSeeker??g.opticalFlowSeeker;
  if(optical!=null)code=optical.targetSignatureType==='optic'?'TV':'IR';
  if(g.radarSeeker!=null){
    const r=g.radarSeeker,active=r.active??true,semiActive=r.semiActive??!(r.active??false);
    code=active?(semiActive?'SARH':'ARH'):'PRH';
  }
  if(!code)return null;
  const parts=[code];
  if(g.inertialNavigation===true){
    parts.push('IOG');
    if(g.inertialNavigationDriftSpeed===0||g.inertialGuidance?.inertialNavigationDriftSpeed===0)parts.push('GNSS');
    if(g.datalink!=null||g.inertialGuidance?.datalink!=null)parts.push('DL');
  }
  if(p.guidance!=null&&manInTheLoop(p))parts.push('MITL');
  const unique=[...new Set(parts)];
  const single={Laser:guidanceNames.laser,GNSS:guidanceNames.sns,IR:guidanceNames.ir,TV:guidanceNames.tv,
    SACLOS:guidanceNames.saclos,MCLOS:'手动视线指令制导',光电:guidanceNames.optical,雷达:guidanceNames.radar,驾束:'驾束制导',
    SARH:'半主动雷达制导（SARH）',ARH:'主动雷达制导（ARH）',PRH:'被动雷达制导（PRH）'};
  return unique.length===1?single[code]:unique.join(' + ');
}

export function projectileParameters(p={},explosives={},locales=new Map()) {
  p=scalar(p);
  const rows=[];
  const add=(label,value)=>rows.push({label,value});
  if(positive(p.mass))add('Projectile Mass',number(p.mass)+' kg');
  if(positive(p.caliber))add('Caliber',number(p.caliber*1000)+' mm');
  if(positive(p.explosiveMass))add('Explosive Mass',number(p.explosiveMass)+' kg');
  if(typeof p.explosiveType==='string'&&p.explosiveType)add('Explosive Type',locales.get('explosiveType/'+p.explosiveType)?.zh||locales.get('explosiveType/'+p.explosiveType)?.en||p.explosiveType);
  const explosive=explosives.explosiveTypes?.[p.explosiveType];
  if(positive(p.explosiveMass)&&positive(explosive?.strengthEquivalent))
    add('TNT equivalent',number(p.explosiveMass*explosive.strengthEquivalent)+' kg');
  const guidance=projectileGuidance(p);
  if(guidance)add('Guidance',guidance);
  const g=p.guidance??{};
  if(manInTheLoop(p))add('Man-in-the-loop',true);
  if(g.inertialNavigation===true)add('惯性导航',true);
  if(g.inertialNavigation===true&&(g.inertialNavigationDriftSpeed===0||g.inertialGuidance?.inertialNavigationDriftSpeed===0))add('卫星导航',true);
  if(g.lockOnAfterLaunch===true)add('发射后锁定',true);
  // The client weaponryinfo.nut maps timeLife to timeGuidance for guided projectiles.
  if((guidanceNames[p.guidanceType]||p.operated===true)&&positive(p.timeLife))add('Missile guidance time',number(p.timeLife)+' s');
  // A laser seeker capture limit is NOT maximum glide or launch range.
  if(p.guidanceType==='laser'&&positive(g.laserSeeker?.rangeMax))
    add('激光导引头捕获距离',number(g.laserSeeker.rangeMax/1000)+' km');
  return rows;
}

// Only include explicitly configured arming limits. The fuse radius and launch
// envelope are not arming distances; neither is the aircraft's release limit.
export function flightParameters(p,beaconBand) {
  p=scalar(p);
  const rows=[];
  const add=(label,value)=>rows.push({label,value});
  const km=(label,value)=>{if(positive(value))add(label,number(value/1000)+' km');};
  const f=p.proximityFuse;
  if(p.hasProximityFuse===true) {
    add('近炸引信',true);
    if(positive(f?.radius))add('近炸半径',number(f.radius)+' m');
    if(positive(f?.timeOut))add('近炸引信解保时间',number(f.timeOut)+' s');
    if(positive(f?.armDistance))add('近炸引信解保距离',number(f.armDistance)+' m');
  }
  // The card shows the Mach limit, else maxSpeed; endSpeed (2000 m/s on most rockets) is only a clamp
  // of the flight model, which the card falls back to.
  const speed=positive(p.maxSpeed)?p.maxSpeed:p.endSpeed;
  if(positive(p.machMax))add('Maximum speed',number(p.machMax)+' M');
  else if(positive(speed))add('Maximum speed',Math.round(speed).toLocaleString('en-US')+' m/s');
  if(!p.guidanceType&&!p.operated)return rows;
  if(positive(p.loadFactorMax))add('Maximum overload',number(p.loadFactorMax)+' G');
  if(p.bulletType==='aam'||p.operated||p.guidance)km('Launch range',p.rangeMax);
  const g=p.guidance??{},s=g.opticalSeeker;
  // weaponryInfo.nut uses a separate beacon test for command guidance.
  const bands=[p.operated&&p.irBeaconBand,g.lineOfSightAutopilot&&g.beaconBand].filter(positive);
  if(!s&&positive(beaconBand)&&bands.length)add('IRCCM',bands.some(b=>b!==beaconBand));
  if(s&&s.targetSignatureType!=='optic') {
    if(p.bulletType==='aam'&&!s.groundVehiclesAsTarget&&positive(s.rangeBand0)){
      add('Aspect',s.rangeBand1>=1000?'All-aspects':'Rear-aspect');
      km('Lock range in rear-aspect',s.rangeBand0);
      km('Lock range in all-aspect',s.rangeBand1);
    }
    const irccm=seekerIrccm(p);
    if(irccm!=null)add('IRCCM',irccm);
    if(p.bulletType==='aam'&&positive(s.lockAngleMax))add('最大锁定角',number(s.lockAngleMax)+'°');
    if(p.bulletType==='aam'&&positive(s.fov))add('导引头视场角',number(s.fov)+'°');
  }
  // Seekers against ground targets (update-loadout-seeker-ranges.mjs marks these rows as well).
  const ground=groundSeekerRanges(p);
  km('Lock range',ground?.lock_m);
  km('Moving target lock range',ground?.moving_m);
  const radar=g.radarSeeker;
  if(radar&&p.guidanceType==='radar'){
    // Look-down: a Doppler filter, or a seeker that ground clutter does not disturb.
    const doppler=first(radar.dopplerSpeed),clutter=radar.groundClutter??true;
    if(doppler!=null&&(!clutter||doppler.presents))
      add('Shoot down',!clutter||(radar.receiver?.antenna?.sideLobesSensitivity??0)<-26?'All-aspects':'Front-aspect');
    km('Lock range',radar.receiver?.range??radar.distance?.maxValue);
    const bands=seekerBands(p);
    if(bands)add('Band',bands);
  }
  if(p.bulletType==='aam'){
    const angles=JSON.stringify(p).matchAll(/"thrustVectoringAngle":([-+.\deE]+)/g);
    add('Thrust vectoring',Array.from(angles,m=>Number(m[1])).some(n=>n>0));
  }
  return rows;
}

/** Facts only some cards show (fuse of armour-piercing stores, control range): refreshed where the Wiki's card has them. */
export function wikiOnlyParameters(p) {
  p=scalar(p);
  const rows=[];
  if(positive(p.fuseDelay))rows.push({label:'Fuze Delay',value:number(p.fuseDelay)+' s'});
  else if(positive(p.fuseDelayDist))rows.push({label:'Fuze Delay',value:number(p.fuseDelayDist)+' m'});
  if(typeof p.explodeTreshold==='number')rows.push({label:'Fuze Sensitivity',value:Number(p.explodeTreshold.toFixed(2))+' mm'});
  if(positive(p.operatedDist))rows.push({label:'Firing range',value:number(p.operatedDist/1000)+' km'});
  return rows;
}

function sharedFacts(sets) {
  return (sets[0]??[]).filter(p=>sets.every(set=>set.some(q=>q.label===p.label&&q.value===p.value)));
}

/** Different files may represent ejection/default variants. Require exact
 * projectile identity and keep every definition for field-by-field comparison. */
export async function rowProjectile(model,row,read,locales=new Map()) {
  const refs=row.game_options;
  if(!Array.isArray(refs)||!refs.length)return null;
  const slots=list(model.WeaponSlots?.WeaponSlot);
  const resolved=[];
  for(const ref of refs) {
    const slot=slots.find(s=>s.index===ref.slot);
    const presets=list(slot?.WeaponPreset).filter(p=>p.name===ref.option);
    if(!presets.length)throw Error('Missing exact game preset '+ref.slot+'/'+ref.option);
    const optionFiles=new Map();
    for(const preset of presets)for(const weapon of list(preset.Weapon)) {
      if(weapon.dummy||!weapon.blk||weapon.trigger==='fuel tanks'||/countermeasure/i.test(weapon.trigger??''))continue;
      // The gun's bullets field can describe belts/sentinels, not a single projectile.
      if(/cannon|machinegun/i.test(weapon.trigger??''))return null;
      const {document,path}=await resolveWeapon(weapon,read);
      if(document.fuelTankGun||document.boosterGun||document.airDropGun||document.undercarriageGun)continue;
      if(!document.bombGun&&!document.rocketGun&&!document.torpedoGun)return null;
      const projectiles=projectileBlocks(document);
      if(projectiles.length!==1)return null;
      optionFiles.set(path,projectiles[0].projectile);
    }
    if(!optionFiles.size)return null;
    resolved.push(...optionFiles);
  }
  const variants=new Map(resolved);
  const [file,projectile]=resolved[0];
  // Bombs carry no bullet name: rack variants ("…_default") are one store when the game names them alike.
  const identity=(f,p)=>p.bulletName??storeName(f,locales);
  if(variants.size>1&&(!identity(file,projectile)||resolved.some(([f,p])=>
    identity(f,p)!==identity(file,projectile)||p.bulletType!==projectile.bulletType)))return null;
  return {file,projectile,variants};
}

// Non-projectile stores have their own properties. Never treat a belt or a
// dispenser's first round as the only ammunition in a mixed loadout.
async function equipmentFacts(model,row,read) {
  const files=new Set(),sets=[];
  for(const ref of row.game_options??[]){
    const slot=list(model.WeaponSlots?.WeaponSlot).find(s=>s.index===ref.slot);
    const presets=list(slot?.WeaponPreset).filter(p=>p.name===ref.option);
    if(!presets.length)return null;
    for(const preset of presets){
      const stores=[];
      for(const w of list(preset.Weapon)){
        if(!w.blk||w.dummy)continue;
        const {document:d,path,bulletsCount}=await resolveWeapon(w,read);
        const count=w.bullets??bulletsCount;
        const kind=d.boosterGun?'助推器':d.fuelTankGun?'副油箱':d.targetingPodGun?'吊舱':
          w.trigger==='countermeasures'?'干扰弹':/^(?:cannon|machine gun|additional gun|gunner\d+)$/i.test(w.trigger)?'航炮机枪':null;
        if(!kind)return null;
        files.add(path);
        stores.push({kind,count,d});
      }
      if(!stores.length)return null;
      const facts=[];
      const add=(label,value)=>facts.push({label,value});
      const kinds=[...new Set(stores.map(s=>s.kind))];
      for(const kind of kinds){
        const group=stores.filter(s=>s.kind===kind);
        const count=group.reduce((n,s)=>n+s.count,0);
        if(kind==='航炮机枪'){
          const rates=group.map(s=>s.d.shotFreq);
          if(positive(rates[0])&&rates.every(n=>n===rates[0]))add('单门射速',Math.round(rates[0]*60)+' 发/分');
          const calibers=group.flatMap(s=>list(s.d.bullet).map(b=>b.caliber));
          if(positive(calibers[0])&&calibers.every(n=>n===calibers[0]))add('Caliber',number(calibers[0]*1000)+' mm');
          continue;
        }
        if(group.every(s=>Number.isInteger(s.count)&&s.count>0))add(kind+'数量',String(count));
        if(kind==='干扰弹'){
          const sizes=group.flatMap(s=>list(s.d.bullet).map(b=>b.caliber));
          if(positive(sizes[0])&&sizes.every(n=>n===sizes[0]))add('Caliber',number(sizes[0]*1000)+' mm');
          continue;
        }
        const common=sharedFacts(group.map(({d})=>{
          const p=d.payload??{},items=[];
          for(const [field,label,unit] of [['length','长度',' m'],['caliber','直径',' mm'],['dragCx','阻力系数','']]){
            if(positive(p[field]))items.push({label:kind+label,value:number(p[field]*(field==='caliber'?1000:1))+unit});
          }
          if(typeof p.autoDrop==='boolean')items.push({label:kind+'自动抛离',value:p.autoDrop});
          if(positive(p.mass)&&count>1)items.push({label:'单个'+kind+'质量',value:number(p.mass)+' kg'});
          return items;
        }));
        facts.push(...common);
      }
      sets.push(facts);
    }
  }
  const parameters=sharedFacts(sets);
  return parameters.length?{parameters,files:[...files],scope:'equipment'}:null;
}

const stemOf=file=>file.toLowerCase().split('/').pop().replace(/\.blkx?$/,'');
/** The game's English name of a store file; a "_default" rack without a name of its own has the store's. */
function storeName(file,locales) {
  const id=stemOf(file);
  return [id,id.replace(/_default.*$/,'')].map(k=>locales.get('weapons/'+k)?.en??locales.get('weapons/'+k+'/short')?.en).find(Boolean);
}

/** The projectile stores of an aircraft's ready-made presets: file → projectile. Guns, tanks and pods are left out. */
export async function presetStores(model,read) {
  const stores=new Map();
  for(const preset of list(model.weapon_presets?.preset)){
    const document=preset.blk?await read(weaponPath(preset.blk)):null;
    for(const w of [...list(document?.Weapon),...list(preset.weaponConfig?.Weapon)]){
      if(!w?.blk||w.dummy||/countermeasure|dummy_weapon/i.test(w.blk))continue;
      if(/cannon|machine|fuel tanks|countermeasures/i.test(w.trigger??''))continue;
      // One preset names its bomb without the extension; a file the snapshot lacks is left out.
      const resolved=await resolveWeapon(/\.blkx?$/i.test(w.blk)?w:{...w,blk:w.blk+'.blk'},read).catch(e=>{if(/^HTTP 404/.test(e.message))return null;throw e;});
      if(!resolved||!['bombGun','rocketGun','torpedoGun'].some(k=>resolved.document[k]))continue;
      const projectiles=projectileBlocks(resolved.document);
      if(projectiles.length===1)stores.set(resolved.path,projectiles[0].projectile);
    }
  }
  return stores;
}

/** Older aircraft have no slot grid: the stores of their own presets that carry the row's exact game name. */
export function fixedStores(stores,row,locales) {
  if(row.game_options?.length||!row.preset_names?.length)return null;
  const name=row.name.replace(/^\d+ × /,'').trim();
  const found=[...stores].filter(([file])=>['weapons/'+stemOf(file),'weapons/'+stemOf(file)+'/short'].some(k=>locales.get(k)?.en===name));
  return found.length?new Map(found):null;
}

/** `stores`: presetStores() of the aircraft, needed for rows without slot references. */
export async function loadoutFacts(model,row,read,explosives,locales=new Map(),beaconBand,stores) {
  let result;
  if(!row.game_options?.length){
    const found=stores&&fixedStores(stores,row,locales);
    if(!found)return null;
    result={variants:found};
  } else result=await rowProjectile(model,row,read,locales);
  if(!result)return equipmentFacts(model,row,read);
  const variants=[...result.variants.values()];
  const core=sharedFacts(variants.map(p=>projectileParameters(p,explosives,locales)));
  const extra=sharedFacts(variants.map(p=>flightParameters(p,beaconBand)));
  return {parameters:[...core,...extra],wikiOnly:sharedFacts(variants.map(wikiOnlyParameters)),files:[...result.variants.keys()],scope:'per_projectile',man_in_the_loop:variants.every(p=>manInTheLoop(p))};
}

export function applyParameters(row,parameters,source) {
  const generated=new Map((row.game_parameter_source?.parameters??[]).map(p=>[p.label,JSON.stringify(p.value)]));
  // Recover the original Wiki values before applying this snapshot. Current game facts win.
  const retained=(row.parameters??[]).filter(p=>generated.get(p.label)!==JSON.stringify(p.value));
  const fallback=new Map((row.game_parameter_source?.wiki_fallback??[]).map(p=>[p.label,p]));
  for(const p of retained)fallback.set(p.label,p);
  const labels=new Set(parameters.map(p=>p.label));
  row.parameters=[...[...fallback.values()].filter(p=>!labels.has(p.label)),...structuredClone(parameters)];
  if(parameters.length||source.file)row.game_parameter_source={...source,parameters:structuredClone(parameters),wiki_fallback:structuredClone([...fallback.values()].filter(p=>labels.has(p.label)))};
  else delete row.game_parameter_source;
  return parameters.length;
}

/** Exact wpcost store identifiers only. No label matching or per-pod damage guesses. */
export function battleZoneDamage(model, row, costs = {}) {
  const list = value => value == null ? [] : Array.isArray(value) ? value : [value];
  const values = [];
  for (const ref of row.game_options ?? []) {
    const slot = list(model.WeaponSlots?.WeaponSlot).find(s => s.index === ref.slot);
    const preset = list(slot?.WeaponPreset).find(p => p.name === ref.option);
    const weapons = list(preset?.Weapon).filter(w => w.blk && !/fueltanks\//i.test(w.blk));
    if (weapons.length !== 1 || weapons[0].bullets !== 1) return null;
    const key = weapons[0].blk.replace(/^.*gamedata\/weapons\//, '').replace(/\.blkx?$/, '').replaceAll('/', '_');
    const damage = costs[key]?.weaponDamage;
    if (!(typeof damage === 'number' && Number.isFinite(damage) && damage >= 0)) return null;
    values.push(damage);
  }
  return values.length && values.every(n => n === values[0]) ? values[0] : null;
}

export function assertLoadoutSnapshot(data,commit) {
  for(const key of ['game_loadout_source','game_loadout_supplement_source','game_loadout_grid_source'])
    if(data[key]?.commit&&data[key].commit!==commit)throw Error('Mismatched loadout snapshot '+key);
  for(const [id,vehicle] of Object.entries(data.vehicles??{})) {
    if(vehicle.loadout_commit&&vehicle.loadout_commit!==commit)throw Error('Mismatched loadout vehicle '+id);
    for(const row of vehicle.weapons??[])if(row.game_options?.length&&row.loadout_commit&&row.loadout_commit!==commit)
      throw Error('Mismatched loadout row '+id+'/'+row.name);
  }
}

export async function main({dataDirectory='Data',fallbackDirectory=process.env.MAP_IMAGE_ROOT}={}) {
  const root=resolve(dataDirectory),data=await json(join(root,'aircraft-loadouts.json'));
  const index=await json(join(root,'datamine/vehicles/index.json'));
  const ammo=await json(join(root,'datamine/ammunition/index.json'));
  const commit=process.env.DATAMINE_COMMIT||index.commit;
  if(!/^[a-f0-9]{40}$/.test(commit??'')||commit!==index.commit||commit!==ammo.commit)
    throw Error('Weapon parameters require matching current game snapshots');
  assertLoadoutSnapshot(data,commit);
  const source=sourceReader(commit);
  const files=new Map(ammo.entries.map(e=>[e.file,e.detailUrl]));
  const documents=new Map();
  const local=async url=>{
    try{return await json(join(root,url.replace(/^\//,'')));}
    catch(e){if(e.code!=='ENOENT'||!fallbackDirectory)throw e;return json(join(fallbackDirectory,url.replace(/^\//,'')));}
  };
  const read=async file=>{
    if(!documents.has(file))documents.set(file,(async()=>{
      if(files.has(file)) {try{return await local(files.get(file));}catch(e){if(e.code!=='ENOENT')throw e;}}
      return source.json(file);
    })());
    return documents.get(file);
  };
  const explosivesFile='aces.vromfs.bin_u/gamedata/damage_model/explosive.blkx';
  const explosives=await source.json(explosivesFile);
  const gameplay=await source.json('aces.vromfs.bin_u/config/gameplay.blkx');
  const beaconBand=gameplay.sensorsConstants?.saclosMissileBeaconInfraRedBrightnessSourceBand??4;
  const locales=weaponLocales(await source.text('lang.vromfs.bin_u/lang/units_weaponry.csv'));
  const costs=await source.json('char.vromfs.bin_u/config/wpcost.blkx');
  const damageReport={source:'War Thunder wpcost weaponDamage',source_revision:commit,vehicle_count:0,weapon_count:0};
  const report={commit,game_version:index.version,vehicles:0,weapons:0,parameters:0,release_limits:0,unsupported:[],changed:{}};
  const entries=new Map(index.entries.map(e=>[e.id,e]));
  const queue=Object.entries(data.vehicles);
  await Promise.all(Array.from({length:6},async()=>{for(;;){
    const item=queue.shift();if(!item)return;const [id,vehicle]=item;
    for(const row of vehicle.weapons??[])delete row.battle_zone_damage;
    const rows=(vehicle.weapons??[]).filter(w=>w.game_options?.length||w.preset_names?.length);
    if(!rows.length)continue;
    const entry=entries.get(id);if(!entry)throw Error('Missing game vehicle '+id);
    const model=await local(entry.detailUrl);
    const stores=rows.some(w=>!w.game_options?.length)?await presetStores(model,read):null;
    let changed=0;
    let hasDamage=false;
    for(const row of rows) {
      if(row.game_options?.length){
        const damage=battleZoneDamage(model,row,costs[id]?.weapons);
        if(damage!=null){row.battle_zone_damage=damage;damageReport.weapon_count++;hasDamage=true;}
        const limits=releaseLimitsForWeapon(model,row);
        if(Object.keys(limits).length){row.release_limit_by_slot=limits;report.release_limits++;}
        else delete row.release_limit_by_slot;
      }
      const result=await loadoutFacts(model,row,read,explosives,locales,beaconBand,stores);
      if(!result){applyParameters(row,[],{});report.unsupported.push({unit_id:id,name:row.name});continue;}
      const {files,scope,man_in_the_loop}=result;
      const parameters=[...result.parameters,...(result.wikiOnly??[]).filter(p=>row.parameters?.some(q=>q.label===p.label))];
      const file=files[0];
      const n=applyParameters(row,parameters,{commit,file,...(files.length>1?{files}:{}),source:sourceUrl(commit,file),
        ...(scope==='per_projectile'?{explosives_source:sourceUrl(commit,explosivesFile),man_in_the_loop}:{}),scope});
      if(n){changed++;report.weapons++;report.parameters+=n;}
    }
    if(changed){report.vehicles++;report.changed[id]=changed;}
    if(hasDamage)damageReport.vehicle_count++;
  }}));
  data.game_parameters={repository,commit,game_version:index.version,vehicles:report.vehicles,weapons:report.weapons};
  data.battle_zone_damage=damageReport;
  const file=join(root,'aircraft-loadouts.json');await writeFile(file+'.next',JSON.stringify(data,null,2)+'\n');await rename(file+'.next',file);
  return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const args=process.argv.slice(2);if(args.length&&(args.length!==2||args[0]!=='--data-dir'))throw Error('Usage: node tools/update-loadout-parameters.mjs [--data-dir path]');
  console.log(JSON.stringify(await main({dataDirectory:args[1]??'Data'})));
}

