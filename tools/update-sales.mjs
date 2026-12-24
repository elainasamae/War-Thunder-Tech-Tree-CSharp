// Current discounts on vehicles, for the struck-out prices of the tech tree.
//
// The game's own shop needs a login, so this reads what Gaijin publishes: the Gaijin Store (old price, new price and the end of
// each offer) and the announcements of in-game sales. An announcement counts only when it can be checked: the vehicle has to be
// named, stand in the announced branch, and the announced price has to be the regular price less the announced percentage.
// Whatever does not add up goes to the log and is not shown.
//
//   node update-sales.mjs --tree <folder with usa-ground.json …> --state <folder> [--out sales.json]
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const STORE = 'https://store.gaijin.net/catalog.php?category=WarThunderPacks&page=';
const NEWS = 'https://warthunder.com';
const TAGS = 'https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/master/char.vromfs.bin_u/config/unittags.blkx';
const DAY = 86400;
const NATIONS = { usa: 'usa', germany: 'germany', ussr: 'ussr', 'great britain': 'britain', britain: 'britain', japan: 'japan', china: 'china', italy: 'italy', france: 'france', sweden: 'sweden', israel: 'israel' };
const BRANCHES = { army: 'ground', 'ground forces': 'ground', aviation: 'aviation', helicopters: 'helicopter', helicopter: 'helicopter', 'bluewater fleet': 'ship', 'coastal fleet': 'boat' };
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

/** "£1,234.50", "10560DP", "1 234,56 €" → a number. */
export function money(text) {
  const digits = text.replace(/&[a-z]+;|&#\d+;/g, ' ').replace(/[^\d.,]/g, '').replace(/^[.,]+|[.,]+$/g, '');
  const cents = digits.match(/^(.*)[.,](\d{1,2})$/);
  const value = cents ? Number(cents[1].replace(/[.,]/g, '') + '.' + cents[2]) : Number(digits.replace(/[.,]/g, ''));
  return digits && Number.isFinite(value) ? value : null;
}

/** Offers of one page of the store: {count, packs: {id: [percent, end]}}. The currency does not matter for the percentage. */
export function storeSales(html) {
  const packs = {};
  let count = 0;
  let before = html.split('data-cart-item-id="')[0];
  for (const block of html.split('data-cart-item-id="').slice(1)) {
    const id = block.match(/^(\d+)"/)?.[1];
    const price = (kind) => block.match(new RegExp(`showcase-item-price__${kind}">\\s*([^<]+)`))?.[1];
    const old = money(price('old') ?? ''), now = money(price('new') ?? '');
    if (id && (price('default') || price('new'))) count += 1;
    if (id && old && now && now < old) {
      const percent = Math.round((1 - now / old) * 100);
      if (percent >= 1 && percent <= 95) packs[id] = [percent, Number(block.match(/data-remain-time-date="(\d{10})"/)?.[1] ?? 0)];
    }
    before = block;
  }
  return { count, packs, last: Math.max(1, ...Array.from(html.matchAll(/href="\?page=(\d+)&(?:amp;)?category=WarThunderPacks/g), (m) => Number(m[1]))) };
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…' };
const decode = (text) => text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) => dec ? String.fromCodePoint(+dec) : hex ? String.fromCodePoint(parseInt(hex, 16)) : ENTITIES[name.toLowerCase()] ?? all);

/** The text of an announcement, line by line, without the page around it. */
export function articleLines(html) {
  let body = html.slice(Math.max(0, html.search(/class="section section--narrow article/)));
  body = body.slice(body.indexOf('>') + 1);
  const end = body.search(/Read more:|Share the news with your friends/);
  if (end > 0) body = body.slice(0, end);
  body = body.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '').replace(/<(?:br|\/p|\/li|\/tr|\/h\d|\/div|\/td|\/th)\b[^>]*>/g, '\n').replace(/<[^>]+>/g, '');
  return decode(body).split('\n').map((line) => line.replace(/[\s\u00a0]+/g, ' ').trim()).filter(Boolean);
}

/** "From December 15th (11:00 GMT) until December 17th (11:00 GMT)" → [start, end] in seconds; the year is the one nearest to `now`. */
export function saleWindow(line, now) {
  const month = MONTHS.join('|');
  const m = line.match(new RegExp(`From (${month}) (\\d{1,2})\\w*\\s*\\((\\d\\d):(\\d\\d) (?:GMT|UTC)\\) until .*?(${month}) (\\d{1,2})\\w*\\s*\\((\\d\\d):(\\d\\d) (?:GMT|UTC)\\)`, 'i'));
  if (!m) return null;
  const at = (year, i) => Date.UTC(year, MONTHS.indexOf(m[i].toLowerCase()), +m[i + 1], +m[i + 2], +m[i + 3]) / 1000;
  const year = new Date(now * 1000).getUTCFullYear();
  const start = [year - 1, year, year + 1].map((y) => at(y, 1)).sort((a, b) => Math.abs(a - now) - Math.abs(b - now))[0];
  let end = at(new Date(start * 1000).getUTCFullYear(), 5);
  if (end < start) end = at(new Date(start * 1000).getUTCFullYear() + 1, 5);
  return end - start <= 60 * DAY ? [start, end] : null;
}

// The same name is spelled in several ways: accents, Cyrillic letters that look Latin, punctuation.
const LOOKALIKES = { а: 'a', в: 'b', е: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x' };
const plain = (text) => ` ${text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[авекмнорстух]/g, (letter) => LOOKALIKES[letter]).replace(/[’'`´]s\b/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const PERCENT = /(\d{1,2})\s?%/;
const eagles = (line) => Array.from(line.matchAll(/(\d{1,2}[,.]\d{3}|\d{2,4})(?= (?:for )?Golden Eagles)/gi), (m) => Number(m[1].replace(/[,.]/, '')));
/** What is left of a price; the game's prices are whole numbers. */
export const reduced = (price, percent) => Math.round((price * (100 - percent)) / 100);

/**
 * Discounts on single vehicles for Golden Eagles. `vehicles` is [{id, name, tree, ge}].
 * Returns {sales: {id: [percent, start, end, price now, regular price]}, open: [what could not be matched]}.
 */
export function vehicleSales(lines, vehicles, now) {
  const sales = {}, open = [];
  const whens = lines.flatMap((line, i) => (/^When\s*:/i.test(line) ? [i] : []));
  let percent = null;
  whens.forEach((at, k) => {
    const window = saleWindow(lines[at], now);
    const where = lines.slice(at + 1, at + 4).find((line) => /^Where\s*:.*>.*Premium/i.test(line));
    if (!window || !where) return;
    const [nations, branches] = where.replace(/^Where\s*:/i, '').split('>').map((part) => part.split('/').map((x) => x.trim().toLowerCase()));
    const trees = nations.flatMap((nation) => branches.map((branch) => `${NATIONS[nation]}-${BRANCHES[branch]}`));
    // The headline stands above "When", the cards of the vehicles below "Where".
    const head = lines.slice(Math.max(k ? whens[k - 1] + 2 : 0, at - 6), at);
    const body = lines.slice(at, whens[k + 1] ?? lines.length);
    const said = [...head].reverse().find((line) => PERCENT.test(line) && /discount|off\b/i.test(line)) ?? body.find((line) => PERCENT.test(line) && /discount/i.test(line) && !/pack|bundle/i.test(line));
    if (said) percent = Number(said.match(PERCENT)[1]);
    if (!percent) return;
    const text = [...head, ...body];
    // The regular price is often named too: "…at the regular price of 9,800 Golden Eagles".
    const regular = text.filter((line) => /regular|usual|full/i.test(line) && /price of/i.test(line)).flatMap((line) => eagles(line.slice(line.search(/(?:regular|usual|full)/i))));
    const prices = new Set(text.flatMap(eagles).filter((price) => !regular.includes(price)));
    const words = plain(text.join(' \n '));
    const named = vehicles.filter((v) => trees.includes(v.tree) && plain(v.name).trim().length > 2 && words.includes(plain(v.name)))
      // "Mi-24P" inside "Mi-24P HFS 80": the longer name counts, unless the shorter one stands alone as well.
      .filter((v, _, all) => !all.some((o) => o !== v && plain(o.name).includes(plain(v.name)) && plain(o.name) !== plain(v.name) && !words.replaceAll(plain(o.name), ' | ').includes(plain(v.name))));
    const used = new Set();
    for (const v of named) {
      let full = v.ge;
      if (!full) {
        // Not on sale otherwise, so the tree has no price: take the announced ones if they leave no doubt.
        const sure = regular.filter((price) => prices.has(reduced(price, percent)));
        const [only] = prices;
        const back = prices.size === 1 && (only * 100) / (100 - percent);
        full = named.length === 1 ? sure[0] ?? (back && Math.abs(back / 10 - Math.round(back / 10)) < 0.06 ? Math.round(back / 10) * 10 : null) : null;
      }
      const price = full && reduced(full, percent);
      if (!price || !prices.has(price)) continue;
      sales[v.id] = [percent, ...window, price, full];
      used.add(price);
    }
    // The tree spells some names differently ("Vautour IIN" – "Vautour IIN(C)", "T-62 №545" – "T-62 N545"): for a price that is left,
    // the only vehicle of the branch that costs this much and shares two words in a row with the headline.
    const title = plain(head.join(' \n '));
    for (const price of prices) {
      if (used.has(price)) continue;
      const near = vehicles.filter((v) => trees.includes(v.tree) && !sales[v.id] && v.ge && reduced(v.ge, percent) === price
        && plain(v.name).trim().split(' ').some((word, i, all) => i && title.includes(` ${all[i - 1]} ${word} `)));
      if (near.length !== 1) continue;
      sales[near[0].id] = [percent, ...window, price, near[0].ge];
      used.add(price);
    }
    const rest = [...prices].filter((price) => !used.has(price));
    if (rest.length || !used.size) open.push(`${percent}% ${where} ${rest.join('/')} ${named.map((v) => `${v.name}=${v.ge}`).join(', ') || 'no vehicle found'}`);
  });
  return { sales, open };
}

/**
 * A sale on everything: "50% discount on all vehicles for Silver Lions and Golden Eagles", "50% discount on all modifications, …",
 * with the updates that are left out. `percent` is for vehicles, `mods` for the purchase of modifications; 0 where nothing is said.
 */
export function generalSale(lines, now) {
  const cars = lines.findIndex((line) => /^\W*\d{1,2}\s?% (?:discount|off) on (?:all )?vehicles(?: for all nations)? for (?:Silver Lions|Golden Eagles)/i.test(line));
  const mods = lines.findIndex((line) => /^\W*\d{1,2}\s?% (?:discount|off) on all modifications\b/i.test(line));
  const at = cars < 0 ? mods : cars;
  if (at < 0) return null;
  const when = lines.slice(0, at).reverse().find((line) => /^When\s*:/i.test(line));
  const window = when && saleWindow(when, now);
  if (!window) return null;
  const from = lines.findIndex((line, i) => i > at && /do(?:es)? not apply/i.test(line));
  const until = lines.findIndex((line, i) => i > at && /^When\s*:/i.test(line));
  const left = from < 0 ? '' : lines.slice(from, Math.min(from + 6, until > from ? until : lines.length)).join('\n');
  const updates = left.match(/released in the (.+?) (?:major )?updates?/i)?.[1].split(/,\s*(?:and )?|\s+and\s+/).map((x) => x.trim()).filter(Boolean) ?? [];
  const percent = (i) => (i < 0 ? 0 : Number(lines[i].match(PERCENT)[1]));
  const line = cars < 0 ? '' : lines[cars];
  // Modifications belong to the same sale only while no other time is given in between.
  const together = mods >= at && !(until > 0 && until < mods);
  return { percent: percent(cars), mods: together ? percent(mods) : 0, start: window[0], end: window[1], sl: /Silver Lions/i.test(line), ge: /Golden Eagles/i.test(line), updates, squadron: !/squadron vehicles/i.test(left) };
}

/** The first day of the oldest of the `count` latest major updates before `start`: a major update brings at least 20 vehicles in a day. */
export function updateStart(dates, count, start) {
  const days = {};
  for (const date of dates) if (date) days[date.slice(0, 10)] = (days[date.slice(0, 10)] ?? 0) + 1;
  const limit = new Date((start + DAY) * 1000).toISOString().slice(0, 10);
  return Object.keys(days).filter((day) => days[day] >= 20 && day <= limit).sort().reverse()[count - 1] ?? null;
}

async function main() {
  const option = (name, other) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : other; };
  const tree = option('tree'), state = option('state'), out = option('out', join(state ?? '.', 'sales.json'));
  if (!tree || !state) throw Error('Usage: update-sales.mjs --tree <folder> --state <folder>');
  await mkdir(state, { recursive: true });
  const read = (path, other) => readFile(path, 'utf8').then(JSON.parse).catch(() => other);
  const save = async (path, value) => { await writeFile(path + '.new', JSON.stringify(value) + '\n'); await rename(path + '.new', path); };
  const get = async (url) => {
    const response = await fetch(url, { signal: AbortSignal.timeout(30000), headers: { 'accept-language': 'en' } });
    if (!response.ok) throw Error(`${url.slice(0, 80)} → ${response.status}`);
    return response.text();
  };
  const now = Math.floor(Date.now() / 1000);
  const before = await read(out, {});
  const problems = [];

  // The store. A page that does not look like the catalogue keeps the last offers; they carry their own end.
  let packs = before.packs ?? {}, count = before.count ?? 0;
  try {
    let found = {}, seen = 0, last = 1;
    for (let page = 1; page <= last && page <= 30; page++) {
      const part = storeSales(await get(STORE + page));
      if (!part.count) throw Error(`store page ${page} has no offers`);
      last = Math.max(last, part.last); seen += part.count; found = { ...found, ...part.packs };
    }
    if (seen < count * 0.6) throw Error(`store shows ${seen} offers, ${count} before`);
    packs = found; count = seen;
  } catch (error) { problems.push(error.message); }

  // The announcements. The first run looks further back; later ones read the newest page and what is new or still running.
  const news = await read(join(state, 'news.json'), {});
  try {
    const pages = Object.keys(news).length ? 1 : 3;
    const links = new Map();
    for (let page = 1; page <= pages; page++) {
      const html = await get(`${NEWS}/en/news${page > 1 ? `/page/${page}` : ''}`);
      for (const [, path, id] of html.matchAll(/href="(\/en\/news\/(\d+)-[\w-]+)"/g)) if (/-(?:shop|special)-|sale|discount|promotion/.test(path)) links.set(id, path);
    }
    if (!links.size) throw Error('no announcements on the news page');
    for (const [id, path] of links) if (!news[id]) news[id] = { path, read: 0, end: 0 };
    for (const [id, item] of Object.entries(news)) {
      if (item.read && (item.end < now || now - item.read < 3 * 3600)) continue;
      const lines = articleLines(await get(NEWS + item.path));
      const ends = lines.map((line) => saleWindow(line, item.first ?? now)?.[1] ?? 0);
      news[id] = { path: item.path, first: item.first ?? now, read: now, end: Math.max(0, ...ends), lines: Math.max(0, ...ends) > now ? lines.slice(0, 400) : [] };
    }
    for (const [id, item] of Object.entries(news)) if (now - item.read > 60 * DAY) delete news[id];
    await save(join(state, 'news.json'), news);
  } catch (error) { problems.push(error.message); }

  const running = Object.values(news).filter((item) => item.end > now && item.lines.length);
  const units = {};
  let all = null;
  if (running.length) {
    const vehicles = [];
    for (const nation of new Set(Object.values(NATIONS))) for (const branch of new Set(Object.values(BRANCHES))) {
      const file = await read(join(tree, `${nation}-${branch}.json`), null);
      for (const v of file?.vehicles ?? []) vehicles.push({ id: v.unit_id, name: v.vehicle, tree: `${nation}-${branch}`, ge: v.purchase_ge ?? null, premium: v.tree_section === 'premium' && v.premium_kind !== 'squadron' });
    }
    if (vehicles.length < 2500) throw Error(`only ${vehicles.length} vehicles in ${tree}`);
    for (const item of running) {
      const { sales, open } = vehicleSales(item.lines, vehicles.filter((v) => v.premium), item.first);
      problems.push(...open.map((text) => `${item.path}: ${text}`));
      for (const [id, sale] of Object.entries(sales)) if (sale[2] > now && !(units[id]?.[0] > sale[0])) units[id] = sale;
      const sale = generalSale(item.lines, item.first);
      if (sale && sale.end > now && !(all && Math.max(all.percent, all.mods) > Math.max(sale.percent, sale.mods))) all = sale;
    }
    if (all) {
      // New vehicles stay at full price. Without their dates nothing can be said about the others: keep quiet then.
      const cache = join(state, 'release-dates.json');
      let dates = await read(cache, null);
      if (!dates || now - dates.read > DAY) {
        try {
          const tags = JSON.parse(await get(TAGS));
          dates = { read: now, units: Object.fromEntries(Object.entries(tags).flatMap(([id, tag]) => (tag?.releaseDate ? [[id, tag.releaseDate.slice(0, 10)]] : []))) };
          await save(cache, dates);
        } catch (error) { problems.push(error.message); }
      }
      const first = all.updates.length ? dates && updateStart(vehicles.map((v) => dates.units[v.id]), all.updates.length, all.start) : '9999';
      if (first) all = { percent: all.percent, mods: all.mods, start: all.start, end: all.end, sl: all.sl, ge: all.ge, squadron: all.squadron, except: vehicles.filter((v) => dates?.units[v.id] >= first).map((v) => v.id) };
      else { problems.push(`general sale without dates of ${all.updates.join(', ')}`); all = null; }
    }
  }
  await save(out, { checked: now, count, packs, units, all });
  console.log(`${count} packs, ${Object.keys(packs).length} on sale; ${Object.keys(units).length} vehicles for Golden Eagles; general sale: ${all ? `${all.percent}%, modifications ${all.mods}%, without ${all.except.length} vehicles` : 'none'}`);
  for (const problem of problems) console.warn('! ' + problem);
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
