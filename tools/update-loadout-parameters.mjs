// Fill missing per-projectile facts for game-backed loadout rows. Match exact
// WeaponSlot/preset references, never names, icons, rack count or another variant.
// Only one unambiguous projectile is accepted. Mounted mass remains separate.
import {readFile,writeFile,rename} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sourceReader,resolveWeapon} from './update-custom-loadouts.mjs';
import {projectileBlocks} from './datamine-ammunition.mjs';
import {manInTheLoop} from './update-loadout-man-in-the-loop.mjs';
import {weaponLocales} from './missile-catalog.mjs';
import {releaseLimitsForWeapon} from './loadout-release-limits.mjs';

const list=v=>v==null?[]:Array.isArray(v)?v:[v];
const positive=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
const number=n=>String(Number(n.toFixed(6)));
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
  if(guidanceNames[p.guidanceType]&&positive(p.timeLife))add('Missile guidance time',number(p.timeLife)+' s');
  // A laser seeker capture limit is NOT maximum glide or launch range.
  if(p.guidanceType==='laser'&&positive(g.laserSeeker?.rangeMax))
    add('激光导引头捕获距离',number(g.laserSeeker.rangeMax/1000)+' km');
  return rows;
}

/** Exact references must ALL resolve to the same single projectile file. Fuel
 * tanks may accompany it, but mixed munitions/belts never acquire a common card. */
export async function rowProjectile(model,row,read) {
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
    if(optionFiles.size!==1)return null;
    resolved.push([...optionFiles][0]);
  }
  if(new Set(resolved.map(([file])=>file)).size!==1)return null;
  return {file:resolved[0][0],projectile:resolved[0][1]};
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
  const locales=weaponLocales(await source.text('lang.vromfs.bin_u/lang/units_weaponry.csv'));
  const costs=await source.json('char.vromfs.bin_u/config/wpcost.blkx');
  const damageReport={source:'War Thunder wpcost weaponDamage',source_revision:commit,vehicle_count:0,weapon_count:0};
  const report={commit,game_version:index.version,vehicles:0,weapons:0,parameters:0,release_limits:0,unsupported:[],changed:{}};
  const entries=new Map(index.entries.map(e=>[e.id,e]));
  const queue=Object.entries(data.vehicles);
  await Promise.all(Array.from({length:6},async()=>{for(;;){
    const item=queue.shift();if(!item)return;const [id,vehicle]=item;
    for(const row of vehicle.weapons??[])delete row.battle_zone_damage;
    for(const row of vehicle.weapons??[])if(!row.game_options?.length&&row.game_parameter_source)applyParameters(row,[],{});
    const rows=(vehicle.weapons??[]).filter(w=>w.game_options?.length);
    if(!rows.length)continue;
    const entry=entries.get(id);if(!entry)throw Error('Missing game vehicle '+id);
    const model=await local(entry.detailUrl);
    let changed=0;
    let hasDamage=false;
    for(const row of rows) {
      const damage=battleZoneDamage(model,row,costs[id]?.weapons);
      if(damage!=null){row.battle_zone_damage=damage;damageReport.weapon_count++;hasDamage=true;}
      const limits=releaseLimitsForWeapon(model,row);
      if(Object.keys(limits).length){row.release_limit_by_slot=limits;report.release_limits++;}
      else delete row.release_limit_by_slot;
      const result=await rowProjectile(model,row,read);
      if(!result){applyParameters(row,[],{});report.unsupported.push({unit_id:id,name:row.name});continue;}
      const parameters=projectileParameters(result.projectile,explosives,locales);
      const n=applyParameters(row,parameters,{commit,file:result.file,source:sourceUrl(commit,result.file),explosives_source:sourceUrl(commit,explosivesFile),scope:'per_projectile',man_in_the_loop:manInTheLoop(result.projectile)});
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

