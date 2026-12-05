import { missileName, missileSensors } from './missile-loadout';
import type { MissileLaunch } from './timeline-entities';
import type { WireEvent } from './timeline-packets';
import type { MissileTrack } from './timeline-tracks';

type Evidence = { prop: number; equipped: Set<string>; station?: string; sensor?: string };
const hitKey = (time: number, from: number, to: number) => `${time}/${from}/${to}`;

/** Projectile properties are interned per battle. A named kill and a hit carrying the same
 * projectile entity establish the model for other launches of that property in this replay. */
export class MissileModels {
  private launches = new Map<MissileTrack, Evidence>();
  private hits = new Map<string, MissileTrack | null>();

  launch(track: MissileTrack, data: MissileLaunch) {
    this.launches.set(track, { prop: data.prop, equipped: new Set(data.equipped?.map(missileName)),
      station: data.weapon ? missileName(data.weapon) : undefined });
  }
  hit(track: MissileTrack, time: number, from: number, to: number) {
    const key = hitKey(time, from, to);
    if (this.hits.size < 65536) this.hits.set(key, this.hits.has(key) && this.hits.get(key) !== track ? null : track);
  }
  sensor(track: MissileTrack, kind: string) {
    const item = this.launches.get(track);
    if (item) item.sensor = kind;
  }
  resolve(events: WireEvent[]) {
    const confirmed = new Map<number, Set<string>>();
    for (const e of events) {
      if (e.kind !== 'kill' || !e.weapon || e.targetSlot === undefined || e.targetWeapon) continue;
      const track = this.hits.get(hitKey(e.timeMs, e.slot, e.targetSlot));
      const prop = track && this.launches.get(track)?.prop;
      if (!prop) continue;
      const models = confirmed.get(prop) ?? new Set<string>();
      models.add(missileName(e.weapon));
      confirmed.set(prop, models);
    }
    // Different aircraft can carry the same property. Intersect their actual equipped models
    // and use the replay's sensor family when available. Retain uncertainty on tied stations.
    const possible = new Map<number, Set<string>>();
    const stations = new Map<number, Set<string>>();
    for (const { prop, equipped, station, sensor } of this.launches.values()) {
      if (!prop || !equipped.size) continue;
      const options = [...equipped].filter(m => !sensor || !missileSensors[m] || missileSensors[m] === sensor);
      const previous = possible.get(prop);
      possible.set(prop, new Set(options.filter(m => !previous || previous.has(m))));
      if (station && options.includes(station)) {
        const values = stations.get(prop) ?? new Set<string>();
        values.add(station);
        stations.set(prop, values);
      }
    }
    for (const [track, { prop }] of this.launches) {
      const known = confirmed.get(prop);
      if (known?.size === 1) { track.model = [...known][0]; continue; }
      if (known) continue;
      const options = possible.get(prop);
      if (options?.size === 1) { track.model = [...options][0]; continue; }
      const guesses = [...stations.get(prop) ?? []].filter(m => options?.has(m));
      if (guesses.length === 1) { track.model = guesses[0]; track.modelEstimated = true; }
    }
  }
}

