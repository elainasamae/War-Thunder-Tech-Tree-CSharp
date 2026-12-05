import { readFile, writeFile } from 'node:fs/promises';

// Follow the game's weaponryinfo.nut seekerIRCCM checks. A missing missile
// definition is unknown, not evidence that it lacks counter-countermeasures.
export function seekerIrccm(rocket) {
  const seeker = rocket?.guidance?.opticalSeeker;
  if (!seeker || !['optical', 'tv'].includes(rocket.guidanceType)) return null;
  return (Number.isFinite(seeker.gateWidth) && Number.isFinite(seeker.fov) && seeker.gateWidth < seeker.fov)
    || (rocket.guidanceType === 'optical' && Number.isFinite(seeker.bandMaskToReject) && seeker.bandMaskToReject !== 0);
}
export function enrichGroundMissiles(ammunition, catalog) {
  const normalize = name => name.normalize('NFKC').replaceAll('М','M').trim();
  const missiles = new Map();
  for(const missile of catalog.missiles) {
    if(seekerIrccm(missile.rocket) === null) continue;
    for(const name of [missile.name,missile.nameEn,missile.nameZh].filter(Boolean)) missiles.set(normalize(name),missile);
  }
  let updated = 0;
  const vehicles = new Set();
  for(const [id,vehicle] of Object.entries(ammunition.vehicles)) {
    for(const round of vehicle.ammunition || []) {
      // Type 91 is also a tank shell name; only supplement actual guided missiles.
      if(!round.characteristics?.some(entry => entry.label === 'Guidance')) continue;
      const missile = missiles.get(normalize(round.name));
      if(!missile) continue;
      round.characteristics = round.characteristics.filter(entry => entry.label !== 'IRCCM');
      round.characteristics.push({label:'IRCCM',value:seekerIrccm(missile.rocket)});
      round.irccm_source = missile.source;
      round.irccm_data_version = catalog.version;
      updated++; vehicles.add(id);
    }
  }
  return {rounds:updated,vehicles:vehicles.size};
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/update-ground-missile-irccm.mjs')) {
  const ammunition=JSON.parse(await readFile('Data/vehicle-ammunition.json','utf8'));
  const catalog=JSON.parse(await readFile('Data/surface-to-air-ballistics.json','utf8'));
  const result=enrichGroundMissiles(ammunition,catalog);
  await writeFile('Data/vehicle-ammunition.json',JSON.stringify(ammunition,null,2)+'\n');
  console.log(JSON.stringify(result));
}
