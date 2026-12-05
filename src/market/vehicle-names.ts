import type { vehicleDisplayNames } from '../shared/vehicle-display-names';

type Names = ReturnType<typeof vehicleDisplayNames>;
type Listing = { name: string; type: string | null; icon: string | null };
const iconAliases: Record<string, string> = {
  firos_resized: 'it_fiat_6614_firos',
  jp_armoredcruiser_kurama_4: 'jp_armoredcruiser_kurama',
  ussr_su_76m_5st_kav_corps_reworkerd: 'ussr_su_76m_5st_kav_corps',
};

export function marketVehicleName(item: Listing, names: Names) {
  if (!['tank', 'aircraft', 'helicopter', 'ship'].includes(item.type ?? '')) return null;
  const icon = item.icon?.match(/^https:\/\/static-ggc\.gaijin\.net\/units\/([\w-]+)\.png(?:\?|$)/i)?.[1].toLowerCase();
  if (!icon) return null;
  for (const id of [icon, iconAliases[icon] ?? icon.replace(/(?:_improved)+$/, '')]) {
    const name = names.label(id, '');
    if (name) return {
      name: name + (item.name.match(/（[^（）]+）$/)?.[0] ?? ''),
      searchNames: names.searchNames(id, item.name),
    };
  }
  return null;
}
