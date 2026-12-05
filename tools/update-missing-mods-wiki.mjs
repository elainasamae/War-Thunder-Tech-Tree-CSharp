// Vehicles without a modification list get one from their official wiki unit page
// (Data/<country>-<type>-mods.json, same fields as the existing lists).
// Usage: node tools/update-missing-mods-wiki.mjs [unit_id ...]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { page } from './update-ground-specs-wiki.mjs';

const unescape = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const strip = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const amount = (s) => (s ? Number(s.replace(/[^\d]/g, '')) || 0 : null);

/** The modification table of a wiki unit page: categories of mods with tier, column and costs. */
export function parseMods(html) {
  const start = html.indexOf('<div class="game-unit_mods-container">');
  if (start < 0) return null;
  const categories = [];
  for (const table of html.slice(start).matchAll(/<table class="game-unit_mods-table">([\s\S]*?)<\/table>/g)) {
    const name = strip(table[1].match(/<thead>([\s\S]*?)<\/thead>/)?.[1] ?? '');
    const mods = [];
    // The wiki closes its table body with a second <tbody>, so the rows are whatever follows the head.
    const body = table[1].split('</thead>').at(-1);
    [...body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].forEach((row, rowIndex) => {
      [...row[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].forEach((cell, columnIndex) => {
        // Prerequisites add data-mod-req-id between these attributes. Read the
        // button's attributes independently so their presence and order do not
        // drop a modification (and lose its original table position).
        const button = [...cell[1].matchAll(/<button\b[^>]*>/g)]
          .map(([tag]) => Object.fromEntries([...tag.matchAll(/([\w-]+)\s*=\s*(["'])(.*?)\2/g)].map((attribute) => [attribute[1], attribute[3]])))
          .find((attributes) => attributes['data-mod-id'] && attributes['data-feature-popover']);
        if (!button) return;
        const popover = unescape(button['data-feature-popover']);
        const line = (label) => {
          const at = popover.indexOf(`<span>${label}</span><span>`);
          const m = at < 0 ? null : popover.slice(at).match(/<\/span><span>([\s\S]*?)<\/span>/);
          return m ? strip(m[1]) : null;
        };
        const ge = popover.match(/<span>(or [\d,]+)<img[^>]*alt="GE"/);
        const research = line('Research:'), purchase = line('Purchase:');
        mods.push({
          mod_id: button['data-mod-id'],
          name: strip(popover.match(/game-unit_popover-header">[\s\S]*?<span>([\s\S]*?)<\/span>/)?.[1] ?? button['data-mod-id']),
          icon_url: popover.match(/<img src="([^"]+)"/)?.[1] ?? null,
          tier: rowIndex + 1,
          column: columnIndex + 1,
          research_display: research,
          research_rp: amount(research),
          purchase_display: purchase,
          purchase_sl: amount(purchase),
          ge_display: ge?.[1] ?? null,
          ge_cost: ge ? amount(ge[1]) : null,
        });
      });
    });
    if (mods.length) categories.push({ name, mods });
  }
  return categories;
}

if (process.argv[1]?.endsWith('update-missing-mods-wiki.mjs')) {
  await mkdir('artifacts/wiki-units', { recursive: true });
  const countries = JSON.parse(await readFile('Data/countries.json', 'utf8')).countries.map((c) => c.code);
  const only = new Set(process.argv.slice(2));
  const failed = [];
  let added = 0;
  for (const country of countries)
    for (const type of ['ground', 'aviation', 'helicopter']) {
      const file = `Data/${country}-${type}-mods.json`;
      const mods = JSON.parse(await readFile(file, 'utf8'));
      const tree = JSON.parse(await readFile(`Data/${country}-${type}.json`, 'utf8'));
      let changed = false;
      for (const v of tree.vehicles) {
        const id = v.unit_id;
        if (only.size ? !only.has(id) : mods.vehicles[id] || (v.group_id && mods.vehicles[v.group_id])) continue;
        try {
          const html = await page(id);
          const categories = html && parseMods(html);
          if (!categories?.length) {
            failed.push(`${id}: no modifications on the wiki page`);
            continue;
          }
          const all = categories.flatMap((c) => c.mods);
          mods.vehicles[id] = {
            vehicle: v.vehicle,
            source_url: `https://wiki.warthunder.com/unit/${id}`,
            categories,
            mod_count: all.length,
            total_research_rp: all.reduce((s, m) => s + (m.research_rp ?? 0), 0),
            total_purchase_sl: all.reduce((s, m) => s + (m.purchase_sl ?? 0), 0),
          };
          changed = true;
          added++;
        } catch (error) {
          failed.push(error.message);
        }
      }
      if (changed) await writeFile(file, JSON.stringify(mods, null, 2) + '\n');
    }
  console.log(`added ${added}`);
  if (failed.length) console.log(failed.join('\n'));
}
