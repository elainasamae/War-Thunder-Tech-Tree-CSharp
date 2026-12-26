// The home page's own texts in every language: src/home/messages.json. They are a few kilobytes, so the page can show at
// once; the file with the texts of the whole site and the names follow (prepareSiteLanguage in site-language.ts).
// Run after a change of the home page, the header or their translations: node src/home/build-messages.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');
const messages = (code) => JSON.parse(read(`src/shared/site-messages.${code}.json`));
const known = messages('en');
// Every quoted Chinese text of these files that has a translation; the last ones stand in the data or in the live header only.
const sources = ['src/home/main.tsx', 'src/home/overview.tsx', 'src/shared/SiteHeader.tsx', 'src/shared/SiteNavigation.tsx',
  'src/shared/theme.tsx', 'src/shared/LanguagePicker.tsx', 'src/replays/countries.ts'];
const quoted = sources.flatMap((file) => [...read(file).matchAll(/'([^'\n]*\p{Script=Han}[^'\n]*)'|"([^"\n]*\p{Script=Han}[^"\n]*)"/gu)].map((match) => match[1] ?? match[2]));
const keys = [...new Set([...quoted, '全部', '胜 {0} / {1} 局', '跟随系统', '选择页面外观，跟随系统会自动切换昼夜主题'])].filter((key) => Object.hasOwn(known, key));
const table = Object.fromEntries(['zh-TW', 'en', 'ru', 'de', 'fr', 'es', 'pt', 'pl', 'ja', 'ko'].map((code) => {
  const own = messages(code);
  return [code, Object.fromEntries(keys.map((key) => [key, own[key] ?? known[key]]))];
}));
writeFileSync(new URL('src/home/messages.json', root), `${JSON.stringify(table, null, 1)}\n`);
console.log(`${keys.length} texts`);
