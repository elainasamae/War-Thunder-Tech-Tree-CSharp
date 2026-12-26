// The names of the market items in the languages of the site, as Gaijin's market itself gives them (the same read-only
// search as the quotes, with another `language`). Kept in a file beside the token; GET /api/market/names?lang=ru.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';

export const MARKET_LANGUAGES: Record<string, string> = {
  en: 'en_US', de: 'de_DE', es: 'es_ES', fr: 'fr_FR', ja: 'ja_JP', ko: 'ko_KR', pl: 'pl_PL', pt: 'pt_PT', ru: 'ru_RU', 'zh-TW': 'zh_TW',
};
const DAY = 24 * 3600_000;
type Saved = Record<string, { at: number; names: Record<string, string> }>;

export function createMarketNames(options: {
  file: string;
  /** All items of the market in one of its languages: item key → name. */
  fetchNames: (language: string) => Promise<Map<string, string>>;
  log?: (line: string) => void;
}) {
  const { file, fetchNames, log = console.log } = options;
  let saved: Saved = {};
  try {
    saved = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    // First run.
  }
  return {
    /** After a round of quotes: every language without names, then at most one whose names are a day old or lack new items. */
    async update(keys: string[], now = Date.now()) {
      const codes = Object.keys(MARKET_LANGUAGES);
      const missing = codes.filter((code) => !saved[code]);
      const age = (code: string) => now - saved[code].at;
      const due = codes
        .filter((code) => saved[code] && (age(code) > DAY || (age(code) > DAY / 4 && keys.some((key) => !Object.hasOwn(saved[code].names, key)))))
        .sort((a, b) => saved[a].at - saved[b].at)
        .slice(0, 1);
      for (const code of [...missing, ...due]) {
        const found = await fetchNames(MARKET_LANGUAGES[code]);
        if (!found.size) continue;
        // Items nobody sells at the moment keep the name they had.
        saved[code] = { at: now, names: { ...saved[code]?.names, ...Object.fromEntries(found) } };
        writeFileSync(`${file}.tmp`, JSON.stringify(saved));
        renameSync(`${file}.tmp`, file);
        log(`market: ${found.size} names in ${code}`);
      }
    },
    /** Names by item id where they differ from the stored (Simplified Chinese) one; English for an item without its own. */
    byId(code: string, items: { id: number; key: string; name: string }[]) {
      const names: Record<string, string> = {};
      for (const { id, key, name } of items) {
        const own = saved[code]?.names[key] ?? saved.en?.names[key];
        if (own && own !== name) names[id] = own;
      }
      return names;
    },
  };
}
