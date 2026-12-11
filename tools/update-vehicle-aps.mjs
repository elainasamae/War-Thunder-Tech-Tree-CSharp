// Extracts the active protection systems (ActiveProtectionSystem in the tank models) from a datamine
// snapshot as published under /datamine/vehicles into vehicle-aps.json for the tech tree's vehicle
// details: coverage angles, target speeds, interceptor counts and timings per module.
//
//   node tools/update-vehicle-aps.mjs [site root, default Data] [output, default Data/vehicle-aps.json]
// The server's release (…/current) carries the newest datamine; the local Data/datamine may be older.
import { readFileSync, writeFileSync } from 'node:fs';

const [root = 'Data', output = 'Data/vehicle-aps.json'] = process.argv.slice(2);
const index = JSON.parse(readFileSync(`${root}/datamine/vehicles/index.json`, 'utf8'));
const pair = (v) => (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) ? v : undefined);
const vehicles = {};
for (const entry of index.entries) {
  if (entry.group === 'aircraft' || !entry.detailUrl) continue;
  const unit = JSON.parse(readFileSync(root + entry.detailUrl, 'utf8'));
  const aps = unit.ActiveProtectionSystem;
  if (!aps || typeof aps !== 'object' || Array.isArray(aps)) continue;
  const modules = Object.entries(aps)
    .filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v))
    .map(([name, m]) => ({
      name,
      // Modules on the turret (or on launchers fixed to it) turn with it; "root" is the hull.
      mount: m.mountNode === 'root' ? 'hull' : 'turret',
      horizontal: pair(m.horAngles),
      vertical: pair(m.verAngles),
      shotCount: m.shotCount,
      targets: Object.entries(m.targets ?? {})
        .map(([type, t]) => ({ type, speed: pair(t.speed) }))
        .filter((t) => t.speed),
    }));
  vehicles[entry.id] = {
    model: aps.model,
    horizontal: pair(aps.horAngles),
    vertical: pair(aps.verAngles),
    targetSpeed: pair(aps.targetSpeed),
    reactionTime: aps.reactionTime,
    reloadTime: aps.reloadTime,
    shotCount: aps.shotCount,
    rearmTime: aps.rearmTime,
    modules,
  };
}
const out = {
  source: index.repository,
  commit: index.commit,
  version: index.version,
  note: 'Angles in degrees, 0° straight ahead and negative to the left; target speeds in m/s.',
  vehicles,
};
writeFileSync(output, `${JSON.stringify(out, null, 1)}\n`);
console.log(`${Object.keys(vehicles).length} vehicles with APS (${index.version})`);
