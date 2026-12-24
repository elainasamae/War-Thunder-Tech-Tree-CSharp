// Refresh the tree's public Gaijin Store reference prices without using an account.
// Keep the unit mapping even when an offer goes off sale. Omit its price until it returns.
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const path = new URL('../src/tree/storePacks.json', import.meta.url);
const base = 'USD';
export function offers(html) {
  const result = {};
  for (const block of html.split('data-cart-item-id="').slice(1)) {
    const id = block.match(/^(\d+)"/)?.[1];
    // The regular price also during a sale: discounts come from tools/update-sales.mjs.
    const label = (block.match(/showcase-item-price__old">\s*([^<]+)/) ?? block.match(/showcase-item-price__(?:default|new)">\s*([^<]+)/))?.[1];
    const value = label?.replace(/&nbsp;/g,' ').trim().match(/^(?:US)?\$\s*(\d+(?:\.\d{1,2})?)$/)?.[1];
    if (id && value && +value > 0) result[id] = +value;
  }
  return result;
}
async function main() {
  const prev = JSON.parse(await readFile(path, 'utf8'));
  const cache = process.argv[2];
  async function get(url, file) {
    if (cache) return readFile(resolve(cache,file),'utf8');
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw Error('Price source unavailable: ' + response.status);
    return response.text();
  }
  const prices = {}, titles = {};
  let last = 1;
  for (let page = 1; page <= last; page++) {
    const html = await get('https://store.gaijin.net/catalog.php?category=WarThunderPacks&page='+page, 'packs'+(page===1?'':page)+'.html');
    const code = html.match(/userCurrency:\s*"([a-z]{3})"/i)?.[1].toUpperCase();
    if (code !== base) throw Error('Expected a USD catalog. Supply cached USD store pages as the first argument.');
    last = Math.max(last, ...Array.from(html.matchAll(/href="\?page=(\d+)&amp;category=WarThunderPacks/g), m=>Number(m[1])));
    const items = offers(html);
    for (const [,slug,id] of html.matchAll(/href="\/story\.php\?title=([^"&]+)&(?:amp;)?ppupPurchaseItemId=(\d+)"/g)) {
      if (Object.hasOwn(prev.units,id)) titles[id] = decodeURIComponent(slug);
    }
    if (last > 30 || !Object.keys(items).length) throw Error('Invalid store catalog');
    for (const [id, value] of Object.entries(items)) if (Object.hasOwn(prev.units,id)) prices[id] = value;
  }
  if (Object.keys(prices).length < Math.max(1, Object.keys(prev.prices).length * 0.75)) throw Error('Incomplete catalog');
  const date = new Date().toISOString().slice(0,10);
  if (Object.keys(prices).some(id => !titles[id])) throw Error('Missing canonical product URL');
  const output = { date, base, prices, titles, units: prev.units };
  await writeFile(path,JSON.stringify(output,null,2)+'\n');
  console.log(date,base,Object.keys(prices).length,'priced packs');
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
