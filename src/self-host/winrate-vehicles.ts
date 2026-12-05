import { readFileSync, realpathSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Live catalogue metadata, never fabricated wins or games. */
export type RankedTank = { id: string; name: string; nation: string; br: number; image: string };
type Entry = { id: string; type: string; name?: string };
type Tree = { country_code?: string; vehicles?: {
  unit_id: string; vehicle?: string; battle_rating_rb?: string | number; image_url?: string;
}[] };
const NATIONS = ['usa', 'germany', 'ussr', 'britain', 'japan', 'china', 'italy', 'france', 'sweden', 'israel'];
const isTankType = (type: string) => type === 'typeMediumTank' || type === 'typeHeavyTank';
const fingerprint = (file: string) => {
  const stat = statSync(file);
  return `${realpathSync(file)}:${stat.mtimeMs}:${stat.size}`;
};

/**
 * Reload after a data refresh or an atomic release switch. Sampling classification depends only on
 * the datamine index, never on display metadata. Zero-sample rows use ground-tree RB >= 12.0.
 * Cup tournament clones are not advertised as ordinary vehicles; real samples are always retained.
 */
export function createRankedTankCatalog(indexFile: string, dataDir?: string) {
  let indexSignature = '', displaySignature = '';
  let entries = new Map<string, Entry>();
  let current: { ids: Set<string>; vehicles: RankedTank[] } = { ids: new Set(), vehicles: [] };
  return () => {
    try {
      const next = fingerprint(indexFile);
      if (next !== indexSignature) {
        const index = JSON.parse(readFileSync(indexFile, 'utf8')) as { entries?: Entry[] };
        if (!Array.isArray(index.entries) || !index.entries.length) return current;
        const updated = new Map(index.entries.filter((entry) => isTankType(entry.type)).map((entry) => [entry.id, entry]));
        if (!updated.size) return current;
        entries = updated;
        current = { ...current, ids: new Set(entries.keys()) };
        indexSignature = next;
      }
    } catch {
      // Keep the last valid classification even when a data refresh is incomplete.
    }
    if (!dataDir || !entries.size) return current;
    try {
      const namesFile = join(dataDir, 'vehicle-names-zh.json');
      let namesStamp = 'missing';
      try { namesStamp = fingerprint(namesFile); } catch {}
      const next = [indexSignature, namesStamp, ...NATIONS.map((nation) => fingerprint(join(dataDir, `${nation}-ground.json`)))].join('|');
      if (next === displaySignature) return current;
      let names: Record<string, string> = {};
      try { names = JSON.parse(readFileSync(namesFile, 'utf8')).vehicles ?? {}; } catch {}
      const vehicles = new Map<string, RankedTank>();
      for (const nation of NATIONS) {
        const tree = JSON.parse(readFileSync(join(dataDir, `${nation}-ground.json`), 'utf8')) as Tree;
        if (!Array.isArray(tree.vehicles)) return current;
        for (const vehicle of tree.vehicles) {
          const entry = entries.get(vehicle.unit_id);
          const br = Number(vehicle.battle_rating_rb);
          if (!entry || !Number.isFinite(br) || br < 12 || /_yt_cup_\d{4}$/.test(vehicle.unit_id)) continue;
          vehicles.set(vehicle.unit_id, {
            id: vehicle.unit_id,
            name: names[vehicle.unit_id] ?? entry.name ?? vehicle.vehicle ?? vehicle.unit_id,
            nation: tree.country_code ?? nation,
            br,
            image: `https://static.encyclopedia.warthunder.com/slots/${vehicle.unit_id}.png`,
          });
        }
      }
      current = { ...current, vehicles: [...vehicles.values()] };
      displaySignature = next;
    } catch {
      // A partial display refresh must not erase metadata or stop sampling newly added tanks.
    }
    return current;
  };
}

