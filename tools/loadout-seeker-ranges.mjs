const distance = value => typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;

// These are seeker distances, never projectile rangeMax or guidance table ranges.
export function groundSeekerRanges(projectile) {
  const seeker = projectile?.guidance?.opticalSeeker;
  if (!['optical', 'tv'].includes(projectile?.guidanceType) || !seeker?.groundVehiclesAsTarget) return null;
  const signature = seeker.targetSignatureType ?? 'infraRed';
  if (!['optic', 'infraRed'].includes(signature)) return null;
  const maximum = distance(seeker.rangeMax);
  const surface = seeker.surfaceAsTarget ? distance(seeker.rangeSurface) : null;
  const lock = surface != null && maximum != null ? Math.min(surface, maximum) : surface ?? maximum;
  const bands = signature === 'optic' ? [distance(seeker.rangeBand0)] : [distance(seeker.rangeBand0), distance(seeker.rangeBand1)];
  // An incomplete IR reference cannot establish an all-aspect ground tracking distance.
  let moving = bands.every(value => value != null) ? Math.min(...bands) : null;
  if (moving != null && maximum != null) moving = Math.min(moving, maximum);
  return lock == null && moving == null ? null : { lock_m: lock, moving_m: moving, signature };
}

/**
 * The projectiles of a loadout row by the exact weapon files update-loadout-parameters.mjs recorded, or null.
 * Names are only the fallback: "Spike NLOS" is no name of the ammunition index, its file is.
 */
export function exactProjectiles(index, load) {
  const urls = new Map();
  for (const entry of index.entries) {
    if (entry.file) urls.set(entry.file.toLowerCase(), [entry.detailUrl, entry.path]);
    for (const use of entry.usedBy ?? [])
      if (use.file) urls.set(use.file.toLowerCase(), [entry.detailUrl.replace(/[^/]+$/, `${use.id.replace(/-\d+$/, '')}.json`), use.path]);
  }
  return async (row) => {
    const source = row.game_parameter_source;
    if (source?.scope !== 'per_projectile' || source.commit !== index.commit) return null;
    const found = [];
    for (const file of source.files ?? [source.file]) {
      const [url, path] = urls.get(file?.toLowerCase()) ?? [];
      if (!url) return null;
      let projectile = await load(url);
      for (const key of path) projectile = projectile?.[key];
      if (!projectile) return null;
      found.push({ file, projectile: projectile.rocket ?? projectile });
    }
    return found.length ? found : null;
  };
}

export function seekerNameKey(name) {
  return String(name ?? '').normalize('NFKC').replaceAll('М', 'M')
    .replace(/^Conformal fuel tank\s*/i, '')
    .replace(/^\d+\s*[×x]\s*/i, '')
    .replace(/\s+(?:air-to-ground missiles?|guided bombs?|guided missiles?|missiles?|rockets?)$/i, '')
    .toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

export function uniqueSeekerCandidates(candidates) {
  const first = candidates[0];
  if (!first?.ranges || candidates.some(item => JSON.stringify(item.ranges) !== JSON.stringify(first.ranges))) return null;
  return { ...first.ranges, sources: [...new Set(candidates.map(item => item.source))] };
}

export function applySeekerRanges(weapon, ranges, field = 'parameters') {
  const parameters = weapon[field] ?? [];
  const retained = parameters.filter(item => !['Lock range', 'Moving target lock range'].includes(item.label));
  const extra = [];
  if (ranges.lock_m != null) extra.push({ label: 'Lock range', value: `${ranges.lock_m / 1000} km` });
  if (ranges.moving_m != null) extra.push({ label: 'Moving target lock range', value: `${ranges.moving_m / 1000} km` });
  const position = retained.findIndex(item => item.label === 'Guidance');
  retained.splice(position < 0 ? 0 : position + 1, 0, ...extra);
  weapon[field] = retained;
  weapon.seeker_ranges = ranges;
}

export function clearSeekerRanges(weapon, field = 'parameters') {
  const old = weapon.seeker_ranges;
  if (!old) return;
  const generated = new Map([['Lock range', old.lock_m], ['Moving target lock range', old.moving_m]]
    .filter(([, value]) => value != null).map(([label, value]) => [label, `${value / 1000} km`]));
  weapon[field] = (weapon[field] ?? []).filter(p => generated.get(p.label) !== p.value);
  delete weapon.seeker_ranges;
}
