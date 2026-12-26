import { isDeepStrictEqual } from 'node:util';

const object = value => value && typeof value === 'object' && !Array.isArray(value);
const metadata = new Set(['vehicle', 'source', 'source_url', 'fetch_status', 'performance_from', 'performance_from_name']);
const controlledFeatures = new Map([
  ['protection.features', ['APS', 'Electro-optical APS', 'ERA', 'LWS']],
  ['protection.support', ['Smoke grenades', 'ESS', 'Dual control', 'LWS', 'Self-entrenching equipment']],
  ['optics.features', ['Laser rangefinder', 'Rangefinder', 'Scout UAV']],
  ['main_gun.features', ['Two-plane stabilizer', 'Vertical stabilizer', 'Shoulder stabilizer', 'Autoloader']],
  ['features', ['Scout plane']],
]);
const at = (value, keys) => keys.reduce((v, key) => v?.[key], value);
function put(value, keys, exists, next) {
  let parent = value;
  for (const key of keys.slice(0, -1)) parent = parent[key] = object(parent[key]) ? parent[key] : {};
  if (exists) parent[keys.at(-1)] = structuredClone(next);
  else delete parent[keys.at(-1)];
}

/** Game values win. Keep the original Wiki value separately so a removed/unavailable game
 * field can fall back to Wiki instead of accidentally retaining an old game-generated value.
 * A newly refreshed Wiki record has no generated source marker and is a fresh baseline.
 * `gaps` ([{ path, value }]) are game values for fields the Wiki normally gives: each fills its field
 * only while nothing else does. They are recorded like the others, so every run decides anew.
 * `absent` ([path]) are fields the game says the vehicle does not have: a Wiki value there becomes null.
 */
export function mergeGameRecord(previous = {}, generated = {}, priorOverrides = [], gaps = [], absent = []) {
  const value = structuredClone(previous);
  if (['datamine', 'game+wiki'].includes(previous.source)) {
    for (const entry of priorOverrides) {
      if (isDeepStrictEqual(at(value, entry.path), entry.value))
        put(value, entry.path, entry.hadPrevious, entry.previous);
    }
  }
  const overrides = [];
  const merge = (fields, keys = []) => {
    for (const [key, next] of Object.entries(fields)) {
      if (!keys.length && metadata.has(key)) continue;
      const field = [...keys, key];
      const controlled = controlledFeatures.get(field.join('.'));
      if (next == null && !controlled) continue;
      if (object(next)) { merge(next, field); continue; }
      const before = at(value, field);
      // These labels include Wiki descriptions (e.g. composite armour). The equipment
      // extractor subsequently reconciles game-controlled feature names independently.
      const result = controlled
        ? [...new Set([...(Array.isArray(before) ? before.filter(label => !controlled.includes(label)) : []), ...(Array.isArray(next) ? next : [])])]
        : Array.isArray(next) && ['features', 'support'].includes(key)
          ? [...new Set([...(Array.isArray(before) ? before : []), ...next])] : next;
      if (Array.isArray(result) && !result.length && !Array.isArray(before)) continue;
      overrides.push({ path: field, hadPrevious: before !== undefined,
        ...(before !== undefined ? { previous: structuredClone(before) } : {}), value: structuredClone(result) });
      put(value, field, true, result);
    }
  };
  merge(generated);
  for (const { path, value: next } of gaps) {
    const before = at(value, path);
    if (next == null || (before != null && before !== '')) continue;
    overrides.push({ path, hadPrevious: before !== undefined,
      ...(before !== undefined ? { previous: before } : {}), value: structuredClone(next) });
    put(value, path, true, next);
  }
  for (const path of absent) {
    const before = at(value, path);
    if (before == null) continue;
    overrides.push({ path, hadPrevious: true, previous: structuredClone(before), value: null });
    put(value, path, true, null);
  }
  for (const key of ['vehicle', 'source_url', 'fetch_status']) if (generated[key] != null) value[key] = generated[key];
  const wiki = Object.keys(previous).length > 0 && previous.source !== 'datamine';
  value.source = wiki ? 'game+wiki' : 'datamine';
  delete value.performance_from;
  delete value.performance_from_name;
  return { value, overrides };
}
