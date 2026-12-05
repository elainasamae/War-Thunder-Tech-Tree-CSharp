import { generateRadarDetails } from './aircraft-radars.mjs';
const radarArgs = process.argv.slice(2);
const radarOption = (name) => {
  const i = radarArgs.indexOf(name);
  return i < 0 ? undefined : radarArgs[i + 1];
};
const radarOptions = {
  dataDir: radarOption('--data-dir'),
  snapshotDir: radarOption('--snapshot-dir'),
  commit: radarOption('--commit'),
};
if (radarArgs.includes('--details-only')) {
  await generateRadarDetails(radarOptions);
  process.exit(0);
}
// Builds Data/aircraft-radars.json: for every aircraft in the datamine snapshot that carries a radar, the
// radar's tracking limits (azimuth / elevation off the nose) and its largest nominal detection range,
// read from the radar's own sensor file in the same datamine commit.
//
//   node tools/update-aircraft-radars.mjs
import fs from 'node:fs/promises';

const index = JSON.parse(await fs.readFile('Data/datamine/vehicles/index.json', 'utf8'));
const repo = 'gszabi99/War-Thunder-Datamine',
  commit = index.commit;
const rawBase = `https://raw.githubusercontent.com/${repo}/${commit}/aces.vromfs.bin_u/`;
const cache = `artifacts/datamine-expanded/cache/${commit}/sensors`;
await fs.mkdir(cache, { recursive: true });

async function sensor(blk) {
  const path = `${blk.toLowerCase()}x`;
  const file = `${cache}/${path.replace(/[\\/]/g, '__')}`;
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    /* not cached yet */
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(rawBase + path, {
      headers: { 'User-Agent': 'WTWIKI-datamine' },
      signal: AbortSignal.timeout(30000),
    }).catch(() => null);
    if (response?.ok) {
      const text = await response.text();
      await fs.writeFile(file, text);
      return JSON.parse(text);
    }
    if (response?.status === 404) return null;
    await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
  }
  throw Error(`could not fetch ${path}`);
}

const list = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const limits = (patterns, pick) => {
  let az = null,
    el = null;
  for (const [name, p] of Object.entries(patterns ?? {})) {
    if (!pick(name) || !Array.isArray(p?.azimuthLimits) || !Array.isArray(p?.elevationLimits))
      continue;
    az = az
      ? [Math.min(az[0], p.azimuthLimits[0]), Math.max(az[1], p.azimuthLimits[1])]
      : [...p.azimuthLimits];
    el = el
      ? [Math.min(el[0], p.elevationLimits[0]), Math.max(el[1], p.elevationLimits[1])]
      : [...p.elevationLimits];
  }
  return az && el ? { azimuth: az, elevation: el } : null;
};
/** Tracking coverage and nominal range of one radar sensor file, or null for other sensors. */
function radarOf(d) {
  if (d?.type !== 'radar') return null;
  const radarPattern = (name) => !/irst|tv|laser/i.test(name);
  // Where the radar can hold a lock: its tracking patterns, else everywhere it can scan.
  const coverage =
    limits(d.scanPatterns, (n) => radarPattern(n) && /track/i.test(n)) ??
    limits(d.scanPatterns, radarPattern);
  if (!coverage) return null;
  const transceivers = [
    ...Object.entries(d.transivers ?? {}),
    ...list(d.transiver).map((t) => ['transiver', t]),
  ].filter(
    ([name, t]) =>
      t &&
      typeof t === 'object' &&
      !/irst|gtm|ground/i.test(name) &&
      t.visibilityType !== 'infraRed' &&
      t.range > 0,
  );
  if (!transceivers.length) return null;
  const range = Math.max(...transceivers.map(([, t]) => t.range));
  return { name: d.name ?? '', ...coverage, range };
}

const aircraft = index.entries.filter((e) => e.group === 'aircraft' && e.detailUrl);
const out = [];
let done = 0;
const queue = [...aircraft];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (queue.length) {
      const entry = queue.shift();
      const doc = JSON.parse(await fs.readFile(`Data${entry.detailUrl}`, 'utf8'));
      let best = null;
      for (const s of list(doc.sensors?.sensor)) {
        if (!s?.blk) continue;
        const radar = radarOf(await sensor(s.blk));
        if (radar && (!best || radar.range > best.range)) best = radar;
      }
      if (best) out.push({ id: entry.id, name: entry.name, nameEn: entry.nameEn, radar: best });
      if (++done % 100 === 0) console.log(`${done}/${aircraft.length}`);
    }
  }),
);
out.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
await fs.writeFile(
  'Data/aircraft-radars.json',
  JSON.stringify({
    repository: index.repository,
    commit,
    version: index.version,
    generatedAt: new Date().toISOString(),
    aircraft: out,
  }),
);
console.log(JSON.stringify({ aircraft: aircraft.length, withRadar: out.length }));

await generateRadarDetails(radarOptions);
