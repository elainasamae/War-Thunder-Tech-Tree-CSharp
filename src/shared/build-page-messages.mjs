// The texts of the two pages without vehicle names (account, feedback), one small file per language: src/shared/page-texts/.
// Such a page shows at once; the file with the texts of the whole site and the names follow (prepareSiteLanguage in
// site-language.ts). Run after a change of these pages, the header or their translations: node src/shared/build-page-messages.mjs
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');
const LANGUAGES = ['zh-TW', 'en', 'ru', 'de', 'fr', 'es', 'pt', 'pl', 'ja', 'ko'];
const code = (folder) => readdirSync(new URL(folder, root)).filter((name) => /\.tsx?$/.test(name)).map((name) => read(folder + name)).join('\n');

/** The keys of `messages` that a page's code can show: every fixed part of the text stands in the code. */
export function keysIn(source, messages) {
  return Object.keys(messages).filter((key) => {
    const parts = key.split(/\{\d+\}/).filter((part) => part.trim());
    return parts.length > 0 && parts.every((part) => source.includes(part));
  });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').at(-1))) {
  mkdirSync(new URL('src/shared/page-texts/', root), { recursive: true });
  const known = JSON.parse(read('src/shared/site-messages.en.json'));
  for (const [page, folder] of [['account', 'src/accounts/'], ['feedback', 'src/feedback/']]) {
    const keys = keysIn(code(folder) + code('src/shared/'), known);
    for (const language of LANGUAGES) {
      const own = JSON.parse(read(`src/shared/site-messages.${language}.json`));
      const table = Object.fromEntries(keys.map((key) => [key, own[key] ?? known[key]]));
      writeFileSync(new URL(`src/shared/page-texts/${page}.${language}.json`, root), `${JSON.stringify(table, null, 1)}\n`);
    }
    console.log(page, keys.length, 'texts');
  }
}
