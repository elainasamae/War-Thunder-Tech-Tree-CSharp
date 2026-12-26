import type { Vehicle } from './types';

const icons = [
  'fighter', 'assault', 'bomber', 'light_tank', 'medium_tank', 'heavy_tank',
  'tank_destroyer', 'spaa', 'gun_boat', 'heavy_gun_boat', 'naval_ferry_barge',
  'destroyer', 'light_cruiser', 'cruiser', 'battlecruiser', 'battleship', 'submarine',
] as const;
export type VehicleClassIconName = (typeof icons)[number];

/** Only reference supported glyphs. Unknown roles keep their text label. */
export function vehicleClassIcon(vehicle: Vehicle): VehicleClassIconName | null {
  const icon = vehicle.classification?.icon;
  return icons.includes(icon as VehicleClassIconName) ? icon as VehicleClassIconName : null;
}

/** Older data without a classification keeps the existing card label. Never display a raw tag. */
export function vehicleClassName(vehicle: Vehicle, chinese: boolean): string | null {
  const classification = vehicle.classification;
  if (!classification) return null;
  const preferred = chinese ? classification.name_zh : classification.name;
  const fallback = chinese ? classification.name : classification.name_zh;
  return preferred?.trim() || fallback?.trim() || null;
}
