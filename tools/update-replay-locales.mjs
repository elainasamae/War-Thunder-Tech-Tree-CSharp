import fs from 'node:fs/promises';
import { parseCsv } from './missile-catalog.mjs';

// Keep replay labels on the same game snapshot as the missile catalogue.
const commit = '277035c4005078f5d142ec6717e416bbb2300fd4';
const files = ['missions_locations.csv', 'missions_versus.csv'];
const base = `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/lang.vromfs.bin_u/lang/`;
const clean = (text = '') => text.replace(/[\u200b-\u200d\ufeff]/g, '').trim();
const labels = {};
const modes = {};
const ambiguous = new Set();
for (const file of files) {
  let text;
  if (process.argv[2]) text = await fs.readFile(`${process.argv[2]}/${file}`, 'utf8');
  else {
    const response = await fetch(base + file);
    if (!response.ok) throw Error(`Locale download failed: ${response.status}`);
    text = await response.text();
  }
  const [header, ...rows] = parseCsv(text);
  const enIndex = header.indexOf('<English>');
  const zhIndex = header.indexOf('<Chinese>');
  if (enIndex < 0 || zhIndex < 0) throw Error('Missing game locale columns');
  for (const row of rows) {
    const en = clean(row[enIndex]),
      zh = clean(row[zhIndex]);
    if (!en || !/[\u3400-\u9fff]/u.test(zh)) continue;
    const key = en.normalize('NFC').replace(/\s+/g, ' ').toLowerCase();
    if (row[0].startsWith('location/') || row[0].endsWith('/name')) labels[key] ??= zh;
    if (/^\[[^\]]+\]/.test(en) && en.length < 180 && !en.includes('\n') && zh.startsWith('【')) {
      if (/^\[[^\]]+\]$/.test(en)) modes[key] ??= zh;
      else if (!ambiguous.has(key)) {
        // Some mission variants share an English name but describe different Chinese
        // sectors. Without a mission ID, compose the generic mode/map instead.
        if (labels[key] && labels[key] !== zh) {
          delete labels[key];
          ambiguous.add(key);
        } else labels[key] = zh;
      }
    }
    if (row[0] === 'missions/_AfD') modes.airDomination = zh;
  }
}
const sorted = (object) =>
  Object.fromEntries(Object.entries(object).sort(([a], [b]) => a.localeCompare(b, 'en')));
await fs.writeFile(
  'src/replays/mission-translations.json',
  JSON.stringify(
    {
      commit,
      sources: files.map((file) => base + file),
      labels: sorted(labels),
      modes: sorted(modes),
    },
    null,
    2,
  ) + '\n',
);
console.log(
  `Imported ${Object.keys(labels).length} mission/map labels and ${Object.keys(modes).length} battle types.`,
);
