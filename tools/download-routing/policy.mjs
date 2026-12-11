import dns from 'node:dns/promises';
import net from 'node:net';
export const YUP_MASTER_HOSTS = new Set([
  'yupmaster.gaijinent.com', 'yupmaster-proxy-01.gaijin.net', 'yupmaster-proxy-02.gaijin.net',
]);
// Official launcher inventories select regional HTTPS seeds dynamically. Match DNS
// labels and the exact CDN suffix, never arbitrary gaijin.net hosts or suffix lookalikes.
export function isGameCdnHost(host) {
  return typeof host === 'string' && host.length <= 253 &&
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+cdn\.gaijin\.net$/.test(host);
}
class SourceHosts extends Set {
  has(host) { return super.has(host) || isGameCdnHost(host) || /^aws-yup-distr-[0-9]+\.gaijinent\.com$/.test(host); }
}
export const SOURCE_HOSTS = new SourceHosts([
  ...YUP_MASTER_HOSTS,
  'warthunder.com','wt-game-replays.warthunder.com','wt-replays-cdnnow.cdn.gaijin.net',
  'market-proxy.gaijin.net','static-ggc.gaijin.net','wt-ugc.cdn.gaijin.net',
  'cdn-live.warthunder.com','static.encyclopedia.warthunder.com','companion-app.warthunder.com',
  'api.github.com','raw.githubusercontent.com','wiki.warthunder.com',
]);
export function isPublicIPv4(ip) {
  if (net.isIP(ip) !== 4) return false; // IPv6 deliberately disabled, including mapped/transition addresses.
  const [a,b,c] = ip.split('.').map(Number);
  return !(a===0 || a===10 || a===127 || a>=224 || (a===100 && b>=64 && b<=127) ||
    (a===169 && b===254) || (a===172 && b>=16 && b<=31) || (a===192 && (b===168 || b===0 || (b===88 && c===99))) ||
    (a===198 && (b===18 || b===19 || (b===51 && c===100))) || (a===203 && b===0 && c===113));
}
export async function publicAddresses(host, lookup = dns.lookup) {
  const result = await lookup(host, { all:true, family:4, verbatim:true });
  if (!result.length || result.some(r => !isPublicIPv4(r.address))) throw Error('NON_PUBLIC_DNS');
  return result;
}
export function publicLookup(host, options, callback) {
  publicAddresses(host).then(rows => callback(null, options?.all ? rows : rows[0].address, 4), callback);
}
export function classify(url, hosts=SOURCE_HOSTS) {
  if (url.username || url.password) throw Error('URL_CREDENTIALS_DENIED');
  if (['127.0.0.1','[::1]','localhost'].includes(url.hostname) && ['http:','https:'].includes(url.protocol)) return 'local';
  if (url.protocol!=='https:' || (url.port && url.port!=='443') || !hosts.has(url.hostname)) throw Error('DESTINATION_DENIED');
  return 'source';
}
