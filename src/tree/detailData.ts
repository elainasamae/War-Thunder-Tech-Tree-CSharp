import type { JsonObject } from './types';

type Reader = <T>(file: string) => Promise<T>;

export async function readVehicleDetail(
  read: Reader,
  tab: string,
  unitId: string,
  originalFile: string,
): Promise<JsonObject | null> {
  try {
    const manifest = await read<{ version: number; tabs: Record<string, string> }>('vehicle-details/index.json');
    const revision = manifest.version === 1 ? manifest.tabs?.[tab] : undefined;
    if (revision && /^[a-f0-9]{16}$/.test(revision) && /^[a-zA-Z0-9_-]+$/.test(unitId)) {
      return await read<JsonObject | null>(`vehicle-details/${tab}-${revision}/${unitId}.json`);
    }
  } catch {
    // A partial/older deployment must remain usable through the original index.
  }
  const index = await read<{ vehicles: Record<string, JsonObject> }>(originalFile);
  return index.vehicles[unitId] ?? null;
}
