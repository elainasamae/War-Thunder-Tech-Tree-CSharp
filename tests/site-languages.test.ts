import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import publicPages from '../src/shared/public-pages.json';
import siteTitles from '../src/shared/site-titles.json';
import { matchSiteLanguage, prefixedLocales, splitLanguagePath } from '../src/shared/site-locales';
import { resolveSiteLanguage } from '../src/shared/site-language';
import { labels, penetrationTitles } from '../src/tree/detailNames';

const messages = (code: string) =>
  JSON.parse(readFileSync(new URL(`../src/shared/site-messages.${code}.json`, import.meta.url), 'utf8')) as Record<string, string>;
// Each slot once: a language may repeat one, as in "{0} {0:battle|battles}".
const placeholders = (text: string) => [...new Set([...text.matchAll(/\{(\d+)[:}]/g)].map((match) => match[1]))].sort().join();

test('browser languages pick the closest supported site language', () => {
  assert.equal(matchSiteLanguage('zh-CN'), 'zh');
  assert.equal(matchSiteLanguage('zh-Hans-SG'), 'zh');
  assert.equal(matchSiteLanguage('zh-TW'), 'zh-TW');
  assert.equal(matchSiteLanguage('zh-Hant-HK'), 'zh-TW');
  assert.equal(matchSiteLanguage('pt-BR'), 'pt');
  assert.equal(matchSiteLanguage('ru'), 'ru');
  assert.equal(matchSiteLanguage('it-IT'), undefined);
  assert.equal(resolveSiteLanguage(['it-IT', 'de-AT', 'en']), 'de');
  assert.equal(resolveSiteLanguage(['it-IT']), 'en');
  assert.equal(resolveSiteLanguage(['ja', 'zh-CN']), 'ja');
  assert.equal(resolveSiteLanguage(['zh-Hans-HK']), 'zh');
  assert.equal(resolveSiteLanguage(['zh_Hant_TW']), 'zh-TW');
});

test('language prefixes map back to the Chinese source page', () => {
  assert.deepEqual(splitLanguagePath('/tree/'), { language: 'zh', path: '/tree/' });
  assert.deepEqual(splitLanguagePath('/en/tree/'), { language: 'en', path: '/tree/' });
  assert.deepEqual(splitLanguagePath('/zh-tw/missiles/3d/'), { language: 'zh-TW', path: '/missiles/3d/' });
  assert.deepEqual(splitLanguagePath('/ru/'), { language: 'ru', path: '/' });
  // /player/ starts with the letters of the Polish prefix but is not a Polish page.
  assert.deepEqual(splitLanguagePath('/player/'), { language: 'zh', path: '/player/' });
  assert.deepEqual(splitLanguagePath('/pl/player/'), { language: 'pl', path: '/player/' });
});

test('every language translates every interface string and keeps its placeholders', () => {
  const english = messages('en');
  for (const { code } of prefixedLocales) {
    const translated = messages(code);
    // A language may already carry strings that reach the English file on another branch.
    for (const source of Object.keys(english)) assert.ok(Object.hasOwn(translated, source), `${code}: missing ${source}`);
    for (const [source, text] of Object.entries(translated)) {
      // A few English entries are empty on purpose (个 is a counter word English leaves out).
      if (english[source] !== '') assert.ok(text.trim(), `${code}: empty translation for ${source}`);
      assert.equal(placeholders(text), placeholders(source), `${code}: placeholders in ${source}`);
      if (code !== 'zh-TW' && code !== 'ja') assert.doesNotMatch(text, /\p{Script=Han}/u, `${code}: Chinese left in ${source}`);
    }
  }
});

test('penetration headings are whole phrases with a translation in every language', () => {
  for (const [mechanism, title] of Object.entries(penetrationTitles)) {
    assert.ok(labels[mechanism], mechanism);
    assert.equal(title.match(/穿深/gu)?.length, 1, title);
    for (const { code } of prefixedLocales) assert.ok(messages(code)[title], `${code}: ${title}`);
  }
});

test('every language has page titles and a public page catalogue', () => {
  const titles: Record<string, Record<string, string>> = siteTitles;
  for (const { code } of prefixedLocales) {
    for (const path of Object.keys(titles.en)) assert.ok(titles[code]?.[path], `${code}: title for ${path}`);
    if (code === 'en') continue;
    const pages = JSON.parse(readFileSync(new URL(`../src/shared/public-pages.${code}.json`, import.meta.url), 'utf8'));
    assert.deepEqual(Object.keys(pages).sort(), Object.keys(publicPages).sort(), code);
  }
});
