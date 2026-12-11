// For aircraft with a custom-loadout grid, adds from the game data (Data/aircraft-loadouts.json):
//   game_presets: the loadouts the game offers ready-made (weapon_presets), as weapons per slot;
//   slot_rules:   options of a slot that need another slot's option (DependentWeaponPreset) or
//                 cannot be carried with it (BannedWeaponPreset), e.g. GBU-12 needs the Sniper pod.
// The game has no names for these presets; they are named after their contents.
import fs from 'node:fs/promises';
import { weaponLocales } from './missile-catalog.mjs';

const commit = process.env.DATAMINE_COMMIT || '277035c4005078f5d142ec6717e416bbb2300fd4';
const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const blkPath = (blk) => `aces.vromfs.bin_u/${blk.toLowerCase().replace(/\.blk$/, '.blkx')}`;

// Keep the existing global fetch: production installs the 16-first/64-fallback routing preload.
export function createPresetReader(
  commit,
  {
    cacheDir = `artifacts/datamine-expanded/cache/${commit}/presets`,
    fetchImpl = (...args) => fetch(...args),
    concurrency = 6,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = {},
) {
  if (!/^[0-9a-f]{40}$/.test(commit)) throw Error('Invalid datamine commit');
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 16)
    throw Error('Invalid concurrency');
  const raw = `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/`;
  const pending = new Map(),
    missing = new Set(),
    queue = [];
  let active = 0;
  const limited = async (fn) => {
    if (active >= concurrency) await new Promise((resolve) => queue.push(resolve));
    else active++;
    try {
      return await fn();
    } finally {
      if (queue.length) queue.shift()();
      else active--;
    }
  };
  const stats = { requests: 0, cacheHits: 0, missing: 0, retries: 0 };
  const text = (path) => {
    if (!pending.has(path))
      pending.set(
        path,
        (async () => {
          const file = `${cacheDir}/${path.replace(/[\\/]/g, '__')}`;
          try {
            const value = await fs.readFile(file, 'utf8');
            stats.cacheHits++;
            return value;
          } catch (error) {
            if (error.code !== 'ENOENT') throw error;
          }
          if (missing.has(path)) return null;
          try {
            await fs.access(file + '.missing');
            missing.add(path);
            return null;
          } catch (error) {
            if (error.code !== 'ENOENT') throw error;
          }
          return limited(async () => {
            for (let attempt = 0; ; attempt++) {
              try {
                stats.requests++;
                const response = await fetchImpl(raw + path, {
                  signal: AbortSignal.timeout(30000),
                });
                if (response.status === 404) {
                  await response.body?.cancel();
                  await fs.mkdir(cacheDir, { recursive: true });
                  await fs.writeFile(file + '.missing', '404\n');
                  missing.add(path);
                  stats.missing++;
                  return null;
                }
                if (!response.ok) {
                  await response.body?.cancel();
                  throw Error(`HTTP ${response.status}`);
                }
                const value = await response.text();
                // Do not cache truncated or invalid JSON. Locale CSV is the only non-JSON input.
                if (path.endsWith('.blkx')) JSON.parse(value);
                await fs.mkdir(cacheDir, { recursive: true });
                const temp = `${file}.${process.pid}.tmp`;
                await fs.writeFile(temp, value);
                await fs.rename(temp, file);
                return value;
              } catch (error) {
                if (attempt >= 3) throw Error(`${path}: ${error.message}`);
                stats.retries++;
                await sleep(1500 * (attempt + 1));
              }
            }
          });
        })().finally(() => pending.delete(path)),
      );
    return pending.get(path);
  };
  return {
    text,
    json: async (path) => {
      const value = await text(path);
      return value === null ? null : JSON.parse(value);
    },
    stats,
  };
}

export async function mapConcurrent(items, concurrency, visit) {
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 16)
    throw Error('Invalid concurrency');
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        await visit(items[index], index);
      }
    }),
  );
}

/**
 * One slot option's stores: [{ name, name_zh, count }]. Racks and pods ("containers") are opened
 * down to what they carry: a TER with 3 LAU-131 pods of 7 APKWS each is 21 APKWS.
 */
export async function optionStores(option, nameOf, readContainer) {
  const stores = new Map();
  const add = async (blk, count, depth = 0) => {
    const container = depth < 4 && /\/containers\//i.test(blk) ? await readContainer(blk) : null;
    if (container?.container && container.blk)
      return add(container.blk, count * (container.bullets ?? 1), depth + 1);
    const name = nameOf(blk);
    const entry = stores.get(name.en) ?? { name: name.en, name_zh: name.zh, count: 0 };
    entry.count += count;
    stores.set(name.en, entry);
  };
  for (const weapon of list(option?.Weapon)) {
    if (!weapon?.blk || weapon.dummy || /dummy_weapon/i.test(weapon.blk)) continue;
    await add(weapon.blk, weapon.bullets ?? 1);
  }
  return [...stores.values()];
}
/** "2 × AIM-9M + 1 × Sniper pod" in English or Chinese. */
export const describe = (stores, zh) =>
  stores.map((s) => `${s.count} × ${(zh && s.name_zh) || s.name}`).join(' + ');

/** Rules and ready-made presets of one flight model. */
export async function gamePresets(model, nameOf, readPreset, readContainer = async () => null) {
  const slots = new Map();
  for (const slot of list(model.WeaponSlots?.WeaponSlot))
    slots.set(slot.index, new Map(list(slot.WeaponPreset).map((o) => [o.name, o])));
  const storesBySlot = new Map();
  const storesFor = (slot, name) => {
    const key = JSON.stringify([slot, name]);
    if (!storesBySlot.has(key))
      storesBySlot.set(key, optionStores(slots.get(slot)?.get(name), nameOf, readContainer));
    return storesBySlot.get(key);
  };
  const option = async (slot, name) => {
    const stores = await storesFor(slot, name);
    return {
      slot,
      option: name,
      name: describe(stores, false) || name,
      name_zh: describe(stores, true) || name,
    };
  };
  const rules = [];
  for (const [slot, options] of slots)
    for (const [name, o] of options) {
      const requires = await Promise.all(
        list(o.DependentWeaponPreset)
          .filter((d) => d?.slot != null)
          .map((d) => option(d.slot, d.preset)),
      );
      const excludes = await Promise.all(
        list(o.BannedWeaponPreset)
          .filter((d) => d?.slot != null)
          .map((d) => option(d.slot, d.preset)),
      );
      if (requires.length || excludes.length)
        rules.push({ ...(await option(slot, name)), requires, excludes });
    }
  const presets = [];
  const definitions = list(model.weapon_presets?.preset).filter((preset) => preset?.blk);
  const documents = new Array(definitions.length);
  await mapConcurrent(definitions, 6, async (preset, i) => {
    documents[i] = await readPreset(preset.blk);
  });
  for (const [i, preset] of definitions.entries()) {
    const doc = documents[i];
    const chosen = list(doc?.Weapon).filter((w) => w?.slot != null && w.preset);
    if (!chosen.length) continue;
    const weapons = (
      await Promise.all(
        chosen.map(async (w) =>
          (await storesFor(w.slot, w.preset)).map((s) => ({ slot: w.slot, ...s })),
        ),
      )
    ).flat();
    if (!weapons.length) continue;
    const total = new Map();
    for (const w of weapons) {
      const t = total.get(w.name) ?? { name: w.name, name_zh: w.name_zh, count: 0 };
      t.count += w.count;
      total.set(w.name, t);
    }
    const isDefault = /_default$/i.test(preset.name);
    presets.push({
      id: preset.name,
      name: `${isDefault ? 'Default: ' : ''}${describe([...total.values()], false)}`,
      name_zh: `${isDefault ? '默认：' : ''}${describe([...total.values()], true)}`,
      ...(preset.reqModification ? { required_mod: preset.reqModification } : {}),
      weapons: weapons.sort((a, b) => a.slot - b.slot),
    });
  }
  return { presets, rules };
}

if (process.argv[1]?.endsWith('update-loadout-game-presets.mjs')) {
  const source = createPresetReader(commit);
  const locales = weaponLocales(await source.text('lang.vromfs.bin_u/lang/units_weaponry.csv'));
  const clean = (s) => s.replace(/[​-‍﻿]/g, '').trim();
  const nameOf = (blk) => {
    const stem = blk
      .split('/')
      .pop()
      .replace(/\.blkx?$/i, '');
    const n = [stem, stem.replace(/_default.*$/, '')]
      .map((k) => locales.get(`weapons/${k}`) ?? locales.get(`weapons/${k.toLowerCase()}`))
      .find((x) => x?.en);
    return { en: n?.en ? clean(n.en) : stem, zh: n?.zh ? clean(n.zh) : null };
  };
  const file = 'Data/aircraft-loadouts.json';
  const data = JSON.parse(await fs.readFile(file, 'utf8'));
  const index = JSON.parse(await fs.readFile('Data/datamine/vehicles/index.json', 'utf8'));
  const models = new Map(index.entries.filter((e) => e.group === 'aircraft').map((e) => [e.id, e]));
  let withPresets = 0,
    withRules = 0;
  const failed = [];
  const entries = Object.entries(data.vehicles);
  let completed = 0;
  const progress = setInterval(
    () =>
      console.error(
        JSON.stringify({
          event: 'game_presets_progress',
          completed,
          total: entries.length,
          withPresets,
          withRules,
          failed: failed.length,
          ...source.stats,
        }),
      ),
    30000,
  );
  progress.unref();
  try {
    await mapConcurrent(entries, 3, async ([id, vehicle]) => {
      delete vehicle.game_presets;
      delete vehicle.slot_rules;
      const entry = models.get(id);
      if (!entry || !vehicle.slot_count) {
        completed++;
        return;
      }
      try {
        const model = JSON.parse(await fs.readFile('Data' + entry.detailUrl, 'utf8'));
        if (!model.WeaponSlots) return;
        const read = (blk) => source.json(blkPath(blk));
        const { presets, rules } = await gamePresets(model, nameOf, read, read);
        if (presets.length) {
          vehicle.game_presets = presets;
          withPresets++;
        }
        if (rules.length) {
          vehicle.slot_rules = rules;
          withRules++;
        }
      } catch (error) {
        failed.push(`${id}: ${error.message}`);
      } finally {
        completed++;
      }
    });
  } finally {
    clearInterval(progress);
  }
  // A network/parse failure is not evidence that a preset disappeared. Keep the old output.
  if (failed.length)
    throw Error(
      `Game presets incomplete (${failed.length} vehicles): ${failed.slice(0, 10).join('; ')}`,
    );
  data.game_presets_source = `gszabi99/War-Thunder-Datamine@${commit} flightmodels (weapon_presets, WeaponSlots)`;
  const temporary = `${file}.${process.pid}.tmp`;
  await fs.writeFile(temporary, JSON.stringify(data, null, 2) + '\n');
  await fs.rename(temporary, file);
  console.log(JSON.stringify({ withPresets, withRules, failed: failed.length }));
}
