import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import {
  armamentRoles,
  armourParts,
  beltNames,
  featureNames,
  labels,
  navalRoles,
} from '../tree/detailNames';

// JSON lookups for bots, read from the live release (the same files the site serves):
//   GET /api/vehicles/search?q=梅卡瓦&country=israel&type=ground&limit=10 (type=naval: ship + boat)
//   GET /api/vehicles/info?id=il_merkava_mk_4m (or q=…)&sections=specifications,aps,…
//   GET /api/weapons/search?q=GBU-15&limit=10
//   GET /api/vehicles/ratings (every unit's battle ratings, for the replay PR)
// Everything is cached per release and dropped when `current` points elsewhere.

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };
type TreeVehicle = JsonObject & { unit_id: string; vehicle: string };
type Country = { code: string; name: string; name_en?: string };
type AmmoEntry = {
  id: string;
  group: string;
  name: string;
  nameEn: string;
  weapon: string;
  file: string;
  path: string[];
  type: string;
  caliber?: number;
  mass?: number;
  speed?: number;
  explosiveMass?: number;
  guidanceType?: string;
  detailUrl: string;
};

export const VEHICLE_TYPES = ['ground', 'aviation', 'helicopter', 'ship', 'boat'] as const;
type VehicleType = (typeof VEHICLE_TYPES)[number];
const TYPE_NAMES = {
  ground: '陆军',
  aviation: '空军',
  helicopter: '直升机',
  ship: '蓝水舰队',
  boat: '近海舰队',
} as const;
/** Ships (bluewater fleet) and boats (coastal fleet); `type=naval` matches both. */
const NAVAL: readonly VehicleType[] = ['ship', 'boat'];
const matchesType = (type: VehicleType, wanted: string | null) =>
  !wanted || type === wanted || (wanted === 'naval' && NAVAL.includes(type));
export const SECTIONS = [
  'specifications',
  'aps',
  'equipment',
  'ammunition',
  'loadouts',
  'modifications',
] as const;
type Section = (typeof SECTIONS)[number];
const DEFAULT_SECTIONS: Section[] = [
  'specifications',
  'aps',
  'equipment',
  'ammunition',
  'loadouts',
];
const ORIGIN = 'https://wtwikiapp.com';

const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': status === 200 ? 'private, max-age=300' : 'no-store',
      ...headers,
    },
  });
const fail = (code: string, error: string, status: number, headers?: Record<string, string>) =>
  reply({ code, error }, status, headers);

/** Lower case without spaces, punctuation or a leading "2 ×", so "AGM-130A" finds "agm130a". */
export const searchKey = (value: unknown) =>
  String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/^\d+\s*[×x]\s*/, '')
    .replace(/[^\p{L}\p{N}]/gu, '');

/** 0 for no match; higher is better: same text, then starts with, then contains. */
export function matchScore(query: string, candidates: unknown[]) {
  let best = 0;
  for (const candidate of candidates) {
    const key = searchKey(candidate);
    if (!key) continue;
    const score = key === query ? 3 : key.startsWith(query) ? 2 : key.includes(query) ? 1 : 0;
    best = Math.max(best, score);
  }
  return best;
}

/** Man in the loop: the pilot can steer the munition from its own camera ("shellFpv" designation). */
export function manInTheLoop(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false;
  return Object.entries(node).some(([key, value]) =>
    key === 'designationSourceType' ? [value].flat().includes('shellFpv') : manInTheLoop(value),
  );
}

/**
 * Adds Chinese names next to the English labels of the wiki-derived data: label_zh, mechanism_zh,
 * name_zh of belts, and features_zh / support_zh / device_zh lists. English fields stay as they are.
 */
export function withChinese<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => withChinese(v)) as T;
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    out[key] = withChinese(v);
    if (key === 'label' && typeof v === 'string' && labels[v]) out.label_zh = labels[v];
    if (key === 'mechanism' && typeof v === 'string') out.mechanism_zh = labels[v] ?? v;
    // Ships: armour zones ("Citadel"), armament groups ("primary") and torpedo setups ("Setup 1").
    if (key === 'part' && typeof v === 'string') out.part_zh = armourParts[v] ?? v;
    if (key === 'role' && typeof v === 'string' && armamentRoles[v]) out.role_zh = armamentRoles[v];
    if (key === 'setup' && typeof v === 'string')
      out.setup_zh = v.replace(/^Setup (\d+)$/, '方案 $1');
    if ((key === 'features' || key === 'support') && Array.isArray(v))
      out[`${key}_zh`] = v.map((x) => (typeof x === 'string' ? (featureNames[x] ?? x) : x));
    if (key === 'device' && v && typeof v === 'object' && !Array.isArray(v))
      out.device_zh = Object.fromEntries(
        Object.entries(v).map(([who, x]) => [
          who,
          typeof x === 'string' ? (featureNames[x] ?? x) : x,
        ]),
      );
  }
  // A gun belt: { name, filling, rounds, penetration_mm }.
  if ('filling' in out && typeof out.name === 'string')
    out.name_zh = beltNames[out.name] ?? out.name;
  return out as T;
}
/** The missile figures bots ask for, read from the round's own block of the data file. */
export function missileFields(block: unknown) {
  if (!block || typeof block !== 'object') return null;
  const b = block as Record<string, unknown>;
  const pick = (o: unknown, keys: string[]) =>
    o && typeof o === 'object'
      ? Object.fromEntries(
          keys
            .filter((k) => (o as Record<string, unknown>)[k] !== undefined)
            .map((k) => [k, (o as Record<string, unknown>)[k]]),
        )
      : null;
  const guidance = (b.guidance ?? {}) as Record<string, unknown>;
  const fuse = b.proximityFuse as Record<string, unknown> | undefined;
  return {
    ...pick(b, [
      'machMax',
      'loadFactorMax',
      'maxDistance',
      'timeLife',
      'timeFire',
      'mass',
      'caliber',
      'hasProximityFuse',
    ]),
    proximityFuseRadius: fuse?.radius ?? null,
    opticalSeeker: pick(guidance.opticalSeeker, [
      'rangeBand0',
      'rangeBand1',
      'fov',
      'lockAngleMax',
      'angleMax',
      'rateMax',
      'targetSignatureType',
    ]),
    radarSeeker: pick(guidance.radarSeeker, ['active', 'angleMax', 'lockAngleMax', 'rateMax']),
    thrustVectoringAngle: b.thrustVectoringAngle ?? null,
  };
}

type Options = { dataDir: string; now?: () => number; limitPerMinute?: number };

export function createVehicleInfoHandler(options: Options) {
  const now = options.now ?? Date.now;
  const perMinute = options.limitPerMinute ?? 60;
  const visits = new Map<string, number[]>();
  let cache: { release: string; values: Map<string, unknown> } | undefined;
  const cached = <T>(release: string, key: string, load: () => T): T => {
    if (cache?.release !== release) cache = { release, values: new Map() };
    if (!cache.values.has(key)) cache.values.set(key, load());
    return cache.values.get(key) as T;
  };
  const read = <T>(release: string, file: string): T =>
    JSON.parse(readFileSync(join(release, file), 'utf8'));
  const optional = <T>(release: string, file: string): T | null => {
    try {
      return read<T>(release, file);
    } catch {
      return null;
    }
  };

  const countries = (release: string) =>
    cached(
      release,
      'countries',
      () => read<{ countries: Country[] }>(release, 'countries.json').countries,
    );
  const names = (release: string) =>
    cached(
      release,
      'names',
      () =>
        optional<{ vehicles: Record<string, string> }>(release, 'vehicle-names-zh.json')
          ?.vehicles ?? {},
    );
  /** Every vehicle of every tree, with its country and type. */
  const vehicles = (release: string) =>
    cached(release, 'vehicles', () => {
      const groundRatings =
        optional<{ vehicles: Record<string, JsonObject> }>(
          release,
          'aircraft-ground-battle-ratings.json',
        )?.vehicles ?? {};
      const list: {
        vehicle: TreeVehicle;
        country: Country;
        type: VehicleType;
      }[] = [];
      for (const country of countries(release))
        for (const type of VEHICLE_TYPES) {
          const tree = optional<{ vehicles: TreeVehicle[] }>(
            release,
            `${country.code}-${type}.json`,
          );
          for (const vehicle of tree?.vehicles ?? [])
            list.push({
              vehicle:
                type === 'aviation' ? { ...vehicle, ...groundRatings[vehicle.unit_id] } : vehicle,
              country,
              type,
            });
        }
      return list;
    });
  const weapons = (release: string) =>
    cached(release, 'weapons', () => {
      const index = optional<{ version: string; entries: AmmoEntry[] }>(
        release,
        'datamine/ammunition/index.json',
      );
      // Only what the answers use: the full index carries large usage lists.
      return {
        version: index?.version ?? null,
        entries: (index?.entries ?? []).map((e) => ({
          id: e.id,
          group: e.group,
          name: e.name,
          nameEn: e.nameEn,
          weapon: e.weapon,
          file: e.file,
          path: e.path,
          type: e.type,
          caliber: e.caliber,
          mass: e.mass,
          speed: e.speed,
          explosiveMass: e.explosiveMass,
          guidanceType: e.guidanceType,
          detailUrl: e.detailUrl,
        })),
      };
    });

  /** Vehicles using each weapon and tank shell penetration (tools/build-weapon-usage.mjs). */
  const usage = (release: string) =>
    cached(
      release,
      'usage',
      () =>
        optional<{ weapons: Record<string, { vehicles: string[]; penetration?: JsonObject }> }>(
          release,
          'weapon-usage.json',
        )?.weapons ?? {},
    );
  const vehicleNames = (release: string) =>
    cached(release, 'vehicle-names', () => {
      const map = new Map<string, string>();
      for (const item of vehicles(release))
        map.set(item.vehicle.unit_id, names(release)[item.vehicle.unit_id] ?? item.vehicle.vehicle);
      return map;
    });

  /** unit id → [AB, RB, SB, RB / SB of aircraft in ground battles], null where a tree has none. */
  const ratings = (release: string) =>
    cached(release, 'ratings', () => {
      const result: Record<string, (number | null)[]> = {};
      const br = (value: Json | undefined) => {
        const number = typeof value === 'string' || typeof value === 'number' ? Number(value) : NaN;
        return Number.isFinite(number) && number > 0 ? number : null;
      };
      for (const { vehicle: v, type } of vehicles(release)) {
        const values = ['ab', 'rb', 'sb', ...(type === 'aviation' ? ['trb', 'tsb'] : [])].map((mode) => br(v[`battle_rating_${mode}`]));
        if (values.some((value) => value !== null)) result[v.unit_id] ??= values;
      }
      return { ratings: result };
    });

  function summary(release: string, item: ReturnType<typeof vehicles>[number]) {
    const v = item.vehicle;
    const br = (mode: string) =>
      v[`battle_rating_${mode}`] == null ? null : Number(v[`battle_rating_${mode}`]);
    return {
      id: v.unit_id,
      name: names(release)[v.unit_id] ?? v.vehicle,
      nameEn: v.vehicle,
      country: { code: item.country.code, name: item.country.name },
      type: item.type,
      typeName: TYPE_NAMES[item.type],
      rank: v.rank_number ?? null,
      rankRoman: v.rank ?? null,
      battleRating: {
        ab: br('ab'),
        rb: br('rb'),
        sb: br('sb'),
        ...(item.type === 'aviation' ? { groundRb: br('trb'), groundSb: br('tsb') } : {}),
      },
      premium: v.premium_kind ?? null,
      researchRp: v.research_rp ?? null,
      purchaseSl: v.purchase_sl ?? null,
      ...(NAVAL.includes(item.type)
        ? {
            role: v.role ?? null,
            roleName: typeof v.role === 'string' ? (navalRoles[v.role] ?? v.role) : null,
          }
        : {}),
      group: v.group_name ?? null,
      image: v.image_url ?? null,
      wiki: v.url ?? null,
    };
  }

  function searchVehicles(release: string, params: URLSearchParams) {
    const query = searchKey(params.get('q'));
    const country = params.get('country');
    const type = params.get('type');
    const limit = Math.min(50, Math.max(1, Number(params.get('limit')) || 10));
    const results = vehicles(release)
      .filter((item) => (!country || item.country.code === country) && matchesType(item.type, type))
      .map((item) => ({
        item,
        score: query
          ? matchScore(query, [
              names(release)[item.vehicle.unit_id],
              item.vehicle.vehicle,
              item.vehicle.unit_id,
            ])
          : 1,
      }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score);
    return {
      total: results.length,
      results: results.slice(0, limit).map((r) => summary(release, r.item)),
    };
  }

  /** The site's per-vehicle detail file for one tab, or null. */
  function detail(release: string, tab: string, id: string) {
    const manifest = cached(release, 'detail-index', () =>
      optional<{ tabs: Record<string, string> }>(release, 'vehicle-details/index.json'),
    );
    const revision = manifest?.tabs?.[tab];
    if (!revision || !/^[a-f0-9]{16}$/.test(revision)) return null;
    const path = join(release, 'vehicle-details', `${tab}-${revision}`, `${id}.json`);
    return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as JsonObject | null) : null;
  }
  const clean = (value: JsonObject | null) => {
    if (!value) return null;
    const { source_url: _source, fetch_status: _status, ...rest } = value;
    return rest;
  };

  function info(release: string, params: URLSearchParams) {
    const id = params.get('id');
    let item = id ? vehicles(release).find((v) => v.vehicle.unit_id === id) : undefined;
    let alternatives: ReturnType<typeof summary>[] = [];
    if (!id) {
      const found = searchVehicles(
        release,
        new URLSearchParams({ ...Object.fromEntries(params), limit: '6' }),
      );
      const first = found.results[0];
      item = first && vehicles(release).find((v) => v.vehicle.unit_id === first.id);
      alternatives = found.results.slice(1);
    }
    if (!item) return null;
    const requested = (params.get('sections') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const sections = (requested.length ? requested : DEFAULT_SECTIONS).filter((s): s is Section =>
      (SECTIONS as readonly string[]).includes(s),
    );
    const unit = item.vehicle.unit_id;
    const naval = NAVAL.includes(item.type);
    const result: Record<string, unknown> = {
      ...summary(release, item),
      gameVersion: weapons(release).version,
    };
    for (const section of sections) {
      if (section === 'aps') {
        if (item.type !== 'ground') continue;
        const aps = cached(release, 'aps', () =>
          optional<{ version: string; vehicles: Record<string, JsonObject> }>(
            release,
            'vehicle-aps.json',
          ),
        );
        result.aps = aps?.vehicles[unit]
          ? { ...aps.vehicles[unit], gameVersion: aps.version }
          : null;
      } else if (section === 'loadouts' || (section === 'equipment' && naval)) {
        if (item.type === 'ground' || naval) continue;
        const loadouts = clean(detail(release, 'loadouts', unit));
        const zh = cached(
          release,
          'loadout-names',
          () =>
            optional<{ names: Record<string, string> }>(release, 'loadout-names-zh.json')?.names ??
            {},
        );
        if (loadouts && Array.isArray(loadouts.weapons))
          loadouts.weapons = loadouts.weapons.map((w) =>
            w && typeof w === 'object' && !Array.isArray(w)
              ? { ...w, name_zh: zh[String(w.name)] ?? w.name }
              : w,
          );
        result.loadouts = loadouts;
      } else if (section === 'modifications') {
        const file = `${item.country.code}-${item.type}-mods.json`;
        const mods = cached(
          release,
          file,
          () => optional<{ vehicles: Record<string, JsonObject> }>(release, file)?.vehicles ?? {},
        );
        const group = item.vehicle.group_id;
        result.modifications = clean(
          mods[unit] ?? (typeof group === 'string' ? mods[group] : null) ?? null,
        );
      } else if (
        section === 'ammunition' &&
        (item.type === 'aviation' || item.type === 'helicopter')
      ) {
        // Aircraft: the guns with their belts (filling, round names, penetration) and the round types
        // of the game data (velocity, mass), from the specifications of the wiki page.
        const spec = clean(detail(release, 'specifications', unit));
        const guns = Array.isArray(spec?.armament) ? spec.armament : [];
        result.ammunition = guns.length
          ? { aircraft: true, weapons: guns.map((gun) => withChinese(gun)) }
          : null;
      } else {
        result[section] = withChinese(clean(detail(release, section, unit)));
      }
    }
    return { ...result, alternatives };
  }

  function searchWeapons(release: string, params: URLSearchParams) {
    const used = usage(release);
    const vehicleName = vehicleNames(release);
    const query = searchKey(params.get('q'));
    const group = params.get('group');
    const limit = Math.min(30, Math.max(1, Number(params.get('limit')) || 10));
    const index = weapons(release);
    const found = index.entries
      .filter((e) => !group || e.group === group)
      .map((entry) => ({
        entry,
        score: matchScore(query, [
          entry.name,
          entry.nameEn,
          entry.weapon,
          entry.file
            .split('/')
            .at(-1)
            ?.replace(/\.blkx$/, ''),
        ]),
      }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score);
    const results = found.slice(0, limit).map(({ entry }) => {
      let block: unknown = null;
      if (entry.guidanceType) {
        try {
          block = JSON.parse(readFileSync(join(release, entry.detailUrl), 'utf8'));
          for (const key of entry.path) block = (block as Record<string, unknown> | null)?.[key];
        } catch {
          block = null;
        }
      }
      const use = used[entry.id];
      return {
        id: entry.id,
        name: entry.name,
        nameEn: entry.nameEn,
        weapon: entry.weapon,
        group: entry.group,
        type: entry.type,
        caliberMm: entry.caliber == null ? null : Math.round(entry.caliber * 1e4) / 10,
        massKg: entry.mass ?? null,
        speedMs: entry.speed ?? null,
        explosiveMassKg: entry.explosiveMass ?? null,
        guidanceType: entry.guidanceType ?? null,
        manInTheLoop: entry.guidanceType ? manInTheLoop(block) : false,
        file: entry.file,
        page: `${ORIGIN}/gamedata/?id=${encodeURIComponent(entry.id)}`,
        data: `${ORIGIN}${entry.detailUrl}`,
        // Where this round is inside the data file (keys and array indexes).
        dataPath: entry.path,
        missile: entry.guidanceType ? missileFields(block) : null,
        vehiclesTotal: use?.vehicles.length ?? 0,
        vehicles: (use?.vehicles ?? [])
          .slice(0, 100)
          .map((id) => ({ id, name: vehicleName.get(id) ?? id })),
        penetration: use?.penetration ? withChinese(use.penetration) : null,
      };
    });
    return { gameVersion: index.version, total: found.length, results };
  }

  const handle = async (request: Request): Promise<Response> => {
    if (request.method !== 'GET') return fail('METHOD_NOT_ALLOWED', '只支持 GET。', 405);
    const url = new URL(request.url);
    const client = request.headers.get('CF-Connecting-IP') || 'unknown';
    const recent = (visits.get(client) ?? []).filter((at) => now() - at < 60000);
    if (recent.length >= perMinute)
      return fail('RATE_LIMITED', `请求过于频繁，每分钟最多 ${perMinute} 次。`, 429, {
        'Retry-After': '30',
      });
    visits.set(client, [...recent, now()]);
    if (visits.size > 2000) visits.delete(visits.keys().next().value!);
    let release: string;
    try {
      release = realpathSync(options.dataDir);
      countries(release);
    } catch {
      return fail('DATA_UNAVAILABLE', '数据暂时不可用。', 503);
    }
    const params = url.searchParams;
    const country = params.get('country');
    if (country && !countries(release).some((c) => c.code === country))
      return fail('INVALID_QUERY', '国家无效。', 400);
    const type = params.get('type');
    if (type && type !== 'naval' && !(VEHICLE_TYPES as readonly string[]).includes(type))
      return fail(
        'INVALID_QUERY',
        '兵种无效，可选 ground、aviation、helicopter、ship、boat、naval（ship + boat）。',
        400,
      );
    const q = params.get('q') ?? '';
    if (q.length > 64) return fail('INVALID_QUERY', '搜索词最多 64 个字符。', 400);
    try {
      if (url.pathname === '/api/vehicles/search') {
        if (!searchKey(q) && !country && !type)
          return fail('INVALID_QUERY', '请提供 q（名称或编号），或按 country / type 筛选。', 400);
        return reply(searchVehicles(release, params));
      }
      if (url.pathname === '/api/vehicles/info') {
        const id = params.get('id');
        if (id ? !/^[a-z0-9_+-]{1,96}$/i.test(id) : !searchKey(q))
          return fail('INVALID_QUERY', '请提供 id（载具编号）或 q（名称）。', 400);
        const result = info(release, params);
        return result ? reply(result) : fail('NOT_FOUND', '没有找到这个载具。', 404);
      }
      if (url.pathname === '/api/vehicles/ratings') return reply(ratings(release));
      if (url.pathname === '/api/weapons/search') {
        if (!searchKey(q)) return fail('INVALID_QUERY', '请提供 q（武器或弹药名称）。', 400);
        return reply(searchWeapons(release, params));
      }
      return fail('NOT_FOUND', '没有这个接口。', 404);
    } catch {
      return fail('LOOKUP_FAILED', '查询失败，请稍后重试。', 500);
    }
  };
  // The live release's battle ratings for the replay PR, null while the data cannot be read.
  const unitRatings = () => {
    try {
      return ratings(realpathSync(options.dataDir)).ratings;
    } catch {
      return null;
    }
  };
  return Object.assign(handle, { ratings: unitRatings });
}
