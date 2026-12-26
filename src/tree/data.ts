import type {
  CountriesIndex,
  DetailTab,
  JsonObject,
  ModNames,
  NameIndex,
  TreeData,
  Vehicle,
  VehicleType,
} from './types';
import { readVehicleDetail } from './detailData';
import { nameRounds } from './displayNames';
import { loadSales } from './sales';
import { addSiteMessages, siteLanguage } from '../shared/site-language';

const cache = new Map<string, Promise<unknown>>();
export function readJson<T>(file: string, valid?: (data: T) => boolean): Promise<T> {
  if (!cache.has(file)) {
    const request = fetch(`${import.meta.env.BASE_URL}${file}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`读取 ${file} 失败（${response.status}）`);
        const data = await response.json();
        // Reject incomplete 200 responses inside the cached promise so Retry can fetch them again.
        if (valid && !valid(data)) throw new Error(file);
        return data;
      })
      .catch((error) => {
        cache.delete(file); // A network failure must remain retryable.
        throw error;
      });
    cache.set(file, request);
  }
  return cache.get(file) as Promise<T>;
}
const text = (value: unknown) => typeof value === 'string' && !!value.trim();
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const nameTable = (value: unknown) =>
  record(value) && Object.values(value).every((name) => typeof name === 'string');
export const loadCountries = () =>
  readJson<CountriesIndex>('countries.json', (index) =>
    Array.isArray(index?.countries) && index.countries.length > 0 &&
    index.countries.every((nation) => text(nation?.code) && text(nation.name) &&
      (nation.types === undefined || record(nation.types))),
  );
export const loadNames = () =>
  readJson<NameIndex>('vehicle-names-zh.json', (index) =>
    nameTable(index?.vehicles) && nameTable(index.groups) &&
    (index.english === undefined || nameTable(index.english)),
  );
/** Modification names in the page's language (tools/build-mod-names.mjs), with the weapons and rounds they mention. */
export const loadModNames = () => readJson<ModNames>(`mod-names-${siteLanguage}.json`).then((names) => {
  // Here these words name belts; the site also has 穿甲 for penetration.
  addSiteMessages(names.terms, ['穿甲', '通用', '曳光']);
  return names;
});
export async function loadTree(country: string, type: VehicleType): Promise<TreeData> {
  const data = readJson<TreeData>(`${country}-${type}.json`, (tree) =>
    tree?.country_code === country && tree.vehicle_type === type &&
    Array.isArray(tree.vehicles) && tree.vehicles.length > 0 &&
    tree.vehicles.every((vehicle) => text(vehicle?.unit_id) && text(vehicle.vehicle) &&
      text(vehicle.rank) && Number.isInteger(vehicle.rank_number)),
  );
  const treeRequest = Promise.all([data, loadSales()]).then(([tree]) => tree);
  if (type !== 'aviation') return treeRequest;
  const [tree, ratings] = await Promise.all([
    treeRequest,
    readJson<{
      vehicles: Record<string, { battle_rating_trb: string; battle_rating_tsb: string }>;
    }>('aircraft-ground-battle-ratings.json'),
  ]);
  return {
    ...tree,
    vehicles: tree.vehicles.map((vehicle) => ({
      ...vehicle,
      ...ratings.vehicles[vehicle.unit_id],
    })),
  };
}
const files: Record<Exclude<DetailTab, 'basic' | 'modifications'>, string> = {
  equipment: 'vehicle-auxiliary-equipment.json',
  specifications: 'vehicle-specifications.json',
  ammunition: 'vehicle-ammunition.json',
  loadouts: 'aircraft-loadouts.json',
};
export async function loadDetail(
  country: string,
  type: VehicleType,
  vehicle: Vehicle,
  tab: DetailTab,
) {
  if (tab === 'basic') return null;
  const file = tab === 'modifications' ? `${country}-${type}-mods.json` : files[tab];
  const detailRequest = tab === 'modifications'
    ? readJson<{ vehicles: Record<string, JsonObject> }>(file).then((index) =>
        index.vehicles[vehicle.unit_id] ?? (vehicle.group_id ? index.vehicles[vehicle.group_id] : null) ?? null)
    : readVehicleDetail(readJson, tab, vehicle.unit_id, file).then((detail) => (tab === 'ammunition' ? nameRounds(detail) : detail));
  const dependenciesRequest =
    tab === 'modifications'
      ? readJson<{ vehicles: Record<string, Record<string, string[]>> }>(
          'modification-dependencies.json',
        )
      : Promise.resolve(null);
  const tierRequest =
    tab === 'modifications'
      ? readJson<{ vehicles: Record<string, { required_to_unlock_next: Record<string, number> }> }>(
          'modification-tier-requirements.json',
        )
      : Promise.resolve(null);
  const loadoutNamesRequest =
    tab === 'loadouts'
      ? readJson<{ names: Record<string, string> }>('loadout-names-zh.json')
      : Promise.resolve(null);
  // Active protection systems come from the datamine, not the wiki pages; ground vehicles only.
  const apsRequest =
    tab === 'specifications' && type === 'ground'
      ? readJson<{ version: string; vehicles: Record<string, JsonObject> }>('vehicle-aps.json')
          .then((index) => {
            const aps = index.vehicles[vehicle.unit_id];
            return aps ? { ...aps, version: index.version } : null;
          })
          .catch(() => null)
      : Promise.resolve(null);
  const [detail, dependencies, tiers, loadoutNames, aps] = await Promise.all([
    detailRequest,
    dependenciesRequest,
    tierRequest,
    loadoutNamesRequest,
    apsRequest,
  ]);
  if (detail && aps) return { ...detail, aps };
  if (detail && loadoutNames && Array.isArray(detail.weapons)) {
    return {
      ...detail,
      weapons: (detail.weapons as JsonObject[]).map((weapon) => ({
        ...weapon,
        name_zh: loadoutNames.names[String(weapon.name)] ?? weapon.name,
      })),
    };
  }
  if (!detail || !dependencies) return detail;
  const requirements = dependencies.vehicles[vehicle.unit_id] ?? {};
  return {
    ...detail,
    tier_requirements: tiers?.vehicles[vehicle.unit_id]?.required_to_unlock_next ?? {},
    categories: (detail.categories as JsonObject[]).map((category) => ({
      ...category,
      mods: (category.mods as JsonObject[]).map((mod) => ({
        ...mod,
        requirement_ids: requirements[String(mod.mod_id)] ?? [],
      })),
    })),
  };
}
export const formatNumber = (value: number | null | undefined) =>
  (value ?? 0).toLocaleString('zh-CN');
export const vehicleName = (vehicle: Vehicle, names: NameIndex | null, chinese: boolean) =>
  chinese ? names?.vehicles[vehicle.unit_id] || vehicle.vehicle : vehicle.vehicle;
