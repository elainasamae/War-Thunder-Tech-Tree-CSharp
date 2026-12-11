import catalog from './replay-launchers.json';
import { Bits } from './timeline-wire';
import { decodeResultsBlk } from './results-blk';

type Launcher = [number, string];
type Station = [number, Launcher[]];
type Aircraft = { options: Record<string, Station>; common: string[]; fixed: Record<string, Launcher[]> };
const aircraft = catalog.aircraft as unknown as Record<string, Aircraft>;
const names: Record<string, string> = catalog.names;
export const missileSensors: Record<string, string | null> = catalog.sensors;
export function missileName(id: string) {
  const key = id.toLowerCase().replace(/_default$/, '');
  return names[id.toLowerCase()] ?? names[key] ?? key;
}

/** The launcher index in the replay is local to its trigger group and the actual equipped preset. */
export function missileLoadout(unit: string, preset?: Uint8Array, custom?: Uint8Array) {
  const plane = Object.hasOwn(aircraft, unit) ? aircraft[unit] : undefined;
  if (!plane) return;
  try {
    let launchers: Launcher[];
    if (custom && custom.length > 1) {
      const bits = new Bits(custom);
      const length = bits.leb();
      if (length > 65536 || bits.bits(4) !== 0) return;
      const selected = decodeResultsBlk(bits.bytes(length * 8)).children.filter(b => b.name === 'Weapon')
        .map(b => `${b.fields.get('slot')}/${b.fields.get('preset')}`);
      const stations: Station[] = [];
      for (const key of [...selected, ...plane.common]) {
        const station = plane.options[key];
        if (!station) return;
        stations.push(station);
      }
      launchers = stations.sort((a, b) => a[0] - b[0]).flatMap(s => s[1]);
    } else {
      if (!preset) return;
      const bits = new Bits(preset);
      const name = new TextDecoder().decode(bits.bytes(bits.leb() * 8));
      if (!Object.hasOwn(plane.fixed, name)) return;
      launchers = plane.fixed[name];
    }
    return { 7: launchers.filter(l => l[0] === 7).map(l => l[1]), 8: launchers.filter(l => l[0] === 8).map(l => l[1]) };
  } catch {
    // A newer or incomplete preset must not discard the aircraft identity or its position.
    return;
  }
}
