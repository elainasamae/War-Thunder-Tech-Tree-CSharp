const primarySite = 'https://wtwikiapp.com';
const siteAliases = 'https://www.wtwikiapp.com,https://wtwiki.pw,https://wtwiki.loc.cc';

// Nginx passes the original Host to the local API. Only configured sites can
// supply the URL authority. The browser's Origin is checked separately by
// each write handler and must still match the particular site in use.
export function createSiteOrigins(
  primary = primarySite,
  aliases = primary === primarySite ? siteAliases : '',
) {
  const origins = [primary, ...aliases.split(',').map((s) => s.trim()).filter(Boolean)];
  const byHost = new Map<string, string>();
  for (const origin of origins) {
    const url = new URL(origin);
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.origin !== origin || !(url.protocol === 'https:' || (local && url.protocol === 'http:')))
      throw new Error('Invalid public site origin');
    byHost.set(url.host, origin);
    if (!url.port) byHost.set(url.host + (url.protocol === 'https:' ? ':443' : ':80'), origin);
  }
  return {
    primary,
    origins,
    requestUrl(host: string | undefined, target: string, browserOrigin: string | undefined) {
      const authority = host?.toLowerCase() ?? '';
      let origin = byHost.get(authority);
      // Server-side jobs and health checks use the loopback listener directly.
      if (!origin && browserOrigin === undefined && /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(authority))
        origin = primary;
      if (!origin || !target.startsWith('/') || /^\/[\\/]/.test(target)) return null;
      return new URL(origin + target);
    },
  };
}
