import { readFileSync, realpathSync, statSync } from 'node:fs';
import { join } from 'node:path';
import vehicleNames from '../../Data/vehicle-names-zh.json';
import weaponNames from '../replays/weapon-names-zh.json';
import launchers from '../replays/replay-launchers.json';
import roles from '../replays/unit-roles.json';
import { applyReplayTables, isTable } from '../replays/game-tables';

type Aircraft = { options: Record<string, unknown>; fixed: Record<string, unknown>; common: string[] };
type Weapons = { names?: unknown; launchers?: { aircraft?: Record<string, Aircraft>; names?: unknown; sensors?: Record<string, string | null> } };

/** /vehicle-names-zh.json: the names of vehicles added after this server was built. */
export function applyVehicleNames(file: unknown): boolean {
  const names = (file as { vehicles?: unknown } | null)?.vehicles;
  if (!isTable(names) || Object.keys(names).length < 1000) return false;
  Object.assign(vehicleNames.vehicles, names);
  return true;
}
/** /replay-weapons.json: weapon names, and which missiles hang where on each aircraft. */
export function applyReplayWeapons(file: unknown): boolean {
  const next = file as Weapons | null, aircraft = next?.launchers?.aircraft;
  if (!isTable(next?.names) || !aircraft || typeof aircraft !== 'object' || !isTable(next?.launchers?.names)) return false;
  Object.assign(weaponNames.names, next.names);
  Object.assign(launchers.names, next.launchers!.names);
  Object.assign(launchers.sensors, next.launchers!.sensors);
  const known = launchers.aircraft as unknown as Record<string, Aircraft>;
  for (const [id, plane] of Object.entries(aircraft)) {
    const old = Object.hasOwn(known, id) ? known[id] : undefined;
    // Slot options and presets the game has dropped stay for the replays recorded with them.
    known[id] = { options: { ...old?.options, ...plane.options }, fixed: { ...old?.fixed, ...plane.fixed }, common: plane.common };
  }
  return true;
}

/** Ground roles of vehicles added after this server was built, from the class in their nation's tree; server only. */
const ROLES: Record<string, string> = { heavy_tank: 'mbt', medium_tank: 'mbt', light_tank: 'light', tank_destroyer: 'light', spaa: 'spaa' };
export function applyVehicleRoles(file: unknown): boolean {
  const vehicles = (file as { vehicles?: { unit_id: string; classification?: { icon?: string } }[] } | null)?.vehicles;
  if (!Array.isArray(vehicles)) return false;
  const known = roles.units as Record<string, string>;
  for (const { unit_id: id, classification } of vehicles) {
    const role = ROLES[classification?.icon ?? ''];
    if (role && !Object.hasOwn(known, id)) known[id] = role;
  }
  return true;
}

const FILES: [string, (file: unknown) => boolean][] = [
  ['replay-tables.json', applyReplayTables], ['replay-weapons.json', applyReplayWeapons], ['vehicle-names-zh.json', applyVehicleNames],
];

const NATIONS = ['usa', 'germany', 'ussr', 'britain', 'japan', 'china', 'italy', 'france', 'sweden', 'israel'];
const SERVER_FILES: typeof FILES = [...FILES, ...NATIONS.map((nation): (typeof FILES)[number] => [`${nation}-ground.json`, applyVehicleRoles])];

/**
 * Keeps the tables in step with the data folder of the live release: reads a file again after a data refresh or an
 * atomic release switch. A missing or incomplete file leaves what is loaded. Returns the names of the files read.
 */
export function createReplayTableFiles(dataDir: string) {
  const seen = new Map<string, string>();
  return (): string[] => SERVER_FILES.flatMap(([name, apply]) => {
    try {
      const file = join(dataDir, name), stat = statSync(file);
      const stamp = `${realpathSync(file)}:${stat.mtimeMs}:${stat.size}`;
      if (seen.get(name) === stamp) return [];
      if (!apply(JSON.parse(readFileSync(file, 'utf8')))) return [];
      seen.set(name, stamp);
      return [name];
    } catch { return []; }
  });
}

/** The same for the replay download server, which has no copy of the site: over HTTPS from the site itself. */
export async function fetchReplayTables(origin: string, load: typeof fetch = fetch): Promise<string[]> {
  const read = await Promise.all(FILES.map(async ([name, apply]) => {
    try {
      const response = await load(`${origin}/${name}`, { signal: AbortSignal.timeout(60000) });
      return response.ok && apply(await response.json()) ? [name] : [];
    } catch { return []; }
  }));
  return read.flat();
}
