// Squadron tag → full name, from the official public squadron leaderboard (JSON, 20 per page).
// The leaderboard lists about 110,000 squadrons; rated ones come first. Run on the server:
//   node tools/update-squadrons.mjs --pages 300   daily: the first 300 pages (rated squadrons)
//   node tools/update-squadrons.mjs               weekly: every page, until the list ends
// Pages are fetched one at a time with a pause; any refusal (403/429/other) stops the run, keeping
// what was read. Output: SQUADRONS_FILE (default /var/lib/wt-site/squadrons.json), merged with the
// previous file: { updated_at, full_at, squadrons: { "<tag as the scoreboard shows it>": { name, members, rank } } }.
import { readFile, rename, writeFile } from 'node:fs/promises';

const file = process.env.SQUADRONS_FILE || '/var/lib/wt-site/squadrons.json';
const url = (page) => `https://warthunder.com/en/community/getclansleaderboard/dif/_hist/page/${page}/sort/dr_era5`;
const option = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? fallback : Number(process.argv[i + 1]);
};

/** The squadrons of one leaderboard page as [tag, { name, members, rank }]. */
export function squadronsOf(page) {
  if (page?.status !== 'ok' || !Array.isArray(page.data)) throw new Error('UNEXPECTED_PAGE');
  return page.data
    .filter((c) => typeof c?.tag === 'string' && c.tag.trim() && typeof c.name === 'string' && c.name.trim())
    .map((c) => {
      const rated = Number(c.astat?.dr_era5_hist) > 0;
      return [
        c.tag.trim().slice(0, 32),
        {
          name: c.name.trim().slice(0, 64),
          members: Number.isSafeInteger(c.members_cnt) ? c.members_cnt : null,
          rank: rated && Number.isSafeInteger(c.pos) ? c.pos + 1 : null,
        },
      ];
    });
}

if (process.argv[1]?.endsWith('update-squadrons.mjs')) {
  const pages = option('--pages', Infinity);
  const delay = option('--delay', 2500);
  let data = { squadrons: {} };
  try {
    data = JSON.parse(await readFile(file, 'utf8'));
  } catch {}
  const squadrons = new Map(Object.entries(data.squadrons ?? {}));
  let read = 0, empty = 0, stopped = null;
  for (let page = 1; page <= pages; page++) {
    let body;
    try {
      const response = await fetch(url(page), {
        headers: { 'User-Agent': 'WTWIKI squadron names (+https://wtwiki.pw)', Accept: 'application/json' },
        redirect: 'manual',
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) {
        stopped = `HTTP ${response.status} at page ${page}`;
        break;
      }
      body = await response.json();
    } catch (error) {
      stopped = `${error.message} at page ${page}`;
      break;
    }
    const found = squadronsOf(body);
    if (!found.length) {
      // The list has ended (two empty pages in a row, in case one page was briefly short).
      if (++empty >= 2) break;
    } else empty = 0;
    for (const [tag, info] of found) squadrons.set(tag, info);
    read++;
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
  const now = new Date().toISOString();
  const out = {
    updated_at: now,
    full_at: pages === Infinity && !stopped ? now : (data.full_at ?? null),
    squadrons: Object.fromEntries(squadrons),
  };
  await writeFile(`${file}.tmp`, JSON.stringify(out));
  await rename(`${file}.tmp`, file);
  console.log(JSON.stringify({ pages: read, squadrons: squadrons.size, stopped }));
}
