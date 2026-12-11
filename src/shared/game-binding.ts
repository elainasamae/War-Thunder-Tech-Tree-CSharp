// The signed-in account's bound game nickname (GET/PUT/DELETE /api/binding). Signed out, or on any
// failure while reading, there is simply no binding.
export type GameBinding = { nickname: string | null; boundAt: string | null };

async function call(method: string, body?: unknown): Promise<GameBinding> {
  const response = await fetch('/api/binding', {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || typeof data !== 'object')
    throw new Error((data as { error?: string } | null)?.error || '操作失败，请稍后重试。');
  return { nickname: typeof data.nickname === 'string' ? data.nickname : null, boundAt: typeof data.boundAt === 'string' ? data.boundAt : null };
}
export const readBinding = () => call('GET').catch(() => null);
export const bindNickname = (nickname: string) => call('PUT', { nickname });
export const unbindNickname = () => call('DELETE');
