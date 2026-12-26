type Entry = {
  name: string;
  kind: string;
  nation: string;
  rank?: number;
  file: string;
  thumbnail?: string;
};

/** Give visually identical catalogue rows a stable name, including when a
 * search only shows one of them. Do not change IDs, skin folders or drafts. */
export function identifyVariants(fleet: Record<string, Entry>) {
  const groups = new Map<string, string[]>();
  for (const [id, v] of Object.entries(fleet)) {
    const key = [v.kind, v.nation, v.rank, v.name].join('|');
    const ids = groups.get(key) ?? [];
    ids.push(id);
    groups.set(key, ids);
  }
  const versions: Record<string, string> = {
    f_16a_block_15_belgium: '比利时 Block 15',
    f_16a_block_5_netherlands: '荷兰 Block 5',
    f_16am_block_15_mlu_belgium: '比利时 Block 15',
    f_16am_block_20_mlu_netherlands: '荷兰 Block 20',
    fw_190a_8_mistel: 'Fw 190 A-8',
    ju_88g_1_mistel: 'Ju 88 G-1',
  };
  const label = (id: string, suffix: string, ids: string[]) => {
    if (versions[id]) return versions[id];
    if (suffix === 'yt_cup_2019') return '2019 赛事版';
    if (suffix) return suffix.replaceAll('_', ' ').toUpperCase();
    if (ids.some((other) => other.startsWith(id + '_'))) return '标准版';
    return id;
  };
  for (const ids of groups.values()) {
    if (ids.length < 2) continue;
    for (const id of ids) {
      const base = ids.find((other) => id.startsWith(other + '_'));
      const suffix = base ? id.slice(base.length + 1) : '';
      const vehicle = fleet[id];
      vehicle.name += ' · ' + label(id, suffix, ids);
      // The tournament cards have no reliable slot images. Use the regular
      // card only for an identical exterior, never for a different model.
      if (base && suffix === 'yt_cup_2019' && fleet[base].file === vehicle.file)
        vehicle.thumbnail = base;
    }
  }
}
