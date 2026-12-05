export type AccountEnv = {
  ACCOUNT_API_URL?: string;
  ACCOUNT_API_KEY?: string;
  ACCOUNT_FETCH?: typeof fetch;
};
export type AccountUser = {
  id: string;
  username: string;
  role: 'member' | 'editor' | 'admin';
  createdAt: string;
  protected?: boolean;
};
const cookieName = '__Host-wt_session';
export function sessionFrom(request: Request) {
  const value = request.headers
    .get('Cookie')
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);
  return value && /^[a-f0-9]{64}$/.test(value) ? value : '';
}
export class AccountUnavailable extends Error {}
function reply(body: unknown, status = 200, cookie?: string) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    Vary: 'Cookie',
  });
  if (cookie) headers.set('Set-Cookie', cookie);
  return new Response(JSON.stringify(body), { status, headers });
}
async function upstream(
  request: Request,
  env: AccountEnv,
  path: string,
  method = 'GET',
  body?: string,
) {
  if (!env.ACCOUNT_API_URL || !env.ACCOUNT_API_KEY) throw new AccountUnavailable();
  const url = new URL(env.ACCOUNT_API_URL),
    local = new URL(request.url);
  const localPreview =
    ['127.0.0.1', 'localhost'].includes(url.hostname) &&
    ['127.0.0.1', 'localhost'].includes(local.hostname) &&
    local.protocol === 'http:';
  if (
    (url.protocol !== 'https:' && !localPreview) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new AccountUnavailable();
  url.pathname = path;
  if (path === '/v1/users') url.search = local.search;
  const headers = {
    Authorization: `Bearer ${env.ACCOUNT_API_KEY}`,
    'Content-Type': 'application/json',
    'X-Session-Token': sessionFrom(request),
    'X-Client-IP': request.headers.get('CF-Connecting-IP') || 'unknown',
  };
  const response = await (env.ACCOUNT_FETCH || fetch)(url, {
    method,
    headers,
    body,
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  const text = await response.text();
  if (text.length > 32000) throw new AccountUnavailable();
  const data = JSON.parse(text) as Record<string, unknown>;
  if (!data || typeof data !== 'object') throw new AccountUnavailable();
  return { status: response.status, data };
}
export async function accountIdentity(
  request: Request,
  env: AccountEnv,
): Promise<AccountUser | null> {
  if (!sessionFrom(request)) return null;
  try {
    const result = await upstream(request, env, '/v1/session');
    if (result.status !== 200) throw new AccountUnavailable();
    const user = result.data.user as AccountUser | null;
    if (
      user &&
      (typeof user.id !== 'string' ||
        typeof user.username !== 'string' ||
        !['member', 'editor', 'admin'].includes(user.role))
    )
      throw new AccountUnavailable();
    return user;
  } catch {
    throw new AccountUnavailable();
  }
}
export async function handleAccounts(request: Request, env: AccountEnv): Promise<Response> {
  const path = new URL(request.url).pathname.replace('/api/accounts', '/v1');
  const allowed = new Map([
    ['/v1/session', 'GET'],
    ['/v1/login', 'POST'],
    ['/v1/register', 'POST'],
    ['/v1/logout', 'POST'],
    ['/v1/password', 'POST'],
    ['/v1/users', 'GET'],
  ]);
  const method =
    allowed.get(path) ||
    (/^\/v1\/users\/[a-f0-9-]{36}\/role$/.test(path)
      ? 'PATCH'
      : /^\/v1\/users\/[a-f0-9-]{36}$/.test(path)
        ? 'DELETE'
        : null);
  if (!method) return reply({ error: '接口不存在。' }, 404);
  if (method !== request.method) return reply({ error: '不支持此操作。' }, 405);
  if (method !== 'GET') {
    if (request.headers.get('Origin') !== new URL(request.url).origin)
      return reply({ error: '请从本站提交。' }, 403);
    if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))
      return reply({ error: '提交格式不正确。' }, 415);
  }
  try {
    if (path === '/v1/session' && !sessionFrom(request)) return reply({ user: null });
    const body = method === 'GET' ? undefined : await request.text();
    if (body && body.length > 8000) return reply({ error: '提交内容过长。' }, 413);
    const { data, status } = await upstream(request, env, path, method, body);
    let cookie: string | undefined;
    const token = data.sessionToken;
    delete data.sessionToken;
    if (['/v1/login', '/v1/register'].includes(path) && status < 300) {
      if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token))
        throw new AccountUnavailable();
      cookie = `${cookieName}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800`;
    }
    if (['/v1/logout', '/v1/password'].includes(path) && status < 300)
      cookie = `${cookieName}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
    return reply(data, status, cookie);
  } catch {
    return reply({ error: '账号服务暂时不可用，请稍后重试。' }, 503);
  }
}
