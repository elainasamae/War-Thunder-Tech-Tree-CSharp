// Gateways may return an HTML error page rather than the API's JSON body.
import type { ReplayResult, ReplayUpdate } from './core';
// Safari reports invalid Response.json() bodies as a DOMException SyntaxError.
export async function readReplayResponse<T>(response: Response): Promise<T> {
  const message = [408, 504].includes(response.status)
    ? '读取回放超时，请稍后重试。'
    : response.ok
      ? '查询服务返回了无效数据，请稍后重试。'
      : '回放查询服务暂时不可用，请稍后重试。';
  const contentType = response.headers.get('Content-Type') || '';
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    await response.body?.cancel();
    throw Error(message);
  }
  let data: unknown;
  try {
    data = await response.json();
  } catch (error) {
    if (error instanceof Error && ['AbortError', 'TimeoutError'].includes(error.name)) throw error;
    throw Error(message);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error(message);
  if (!response.ok) {
    const error = (data as { error?: unknown }).error;
    throw Error(typeof error === 'string' && error.length <= 1024 ? error : message);
  }
  return data as T;
}

export async function readReplayStream(
  response: Response,
  onUpdate: (update: Extract<ReplayUpdate, { type: 'result' }>) => void,
): Promise<ReplayResult> {
  if (
    !response.ok ||
    !/^application\/x-ndjson(?:\s*;|$)/i.test(response.headers.get('Content-Type') || '')
  )
    return readReplayResponse<ReplayResult>(response);
  const reader = response.body?.getReader();
  if (!reader) throw Error('查询服务未返回有效回放数据。');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let buffer = '',
    bytes = 0,
    result: ReplayResult | undefined,
    done = false;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.length;
      if (bytes > 33554432) throw Error('回放查询数据过长，请减少查询场数。');
      buffer += decoder.decode(chunk.value, { stream: true });
      if (buffer.length > 1048576) throw Error('查询服务返回了无效数据。');
      let end: number;
      while ((end = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        if (!line.trim()) continue;
        const update = JSON.parse(line) as ReplayUpdate;
        if (update.type === 'ping') continue;
        if (update.type === 'error') throw Error(update.error);
        if (update.type === 'patch') {
          if (
            !result ||
            !update.item ||
            !result.items.some((i) => i.id === update.item.id) ||
            (update.performance && update.performance.replayId !== update.item.id)
          )
            throw Error('查询服务未返回有效回放数据。');
          result = {
            ...result,
            items: result.items.map((i) => (i.id === update.item.id ? update.item : i)),
          };
          if (update.performance)
            result.battlePerformances = [
              ...(result.battlePerformances ?? []).filter((s) => s.replayId !== update.item.id),
              update.performance,
            ];
          // Keep card statistics aligned with the newest-first replay order.
          if (result.battlePerformances) {
            const values = new Map(result.battlePerformances.map((s) => [s.replayId, s]));
            result.battlePerformances = result.items.flatMap((i) => values.get(i.id) ?? []);
          }
          onUpdate({
            type: 'result',
            value: result,
            phase: update.phase,
            loaded: update.loaded,
            total: update.total,
          });
          continue;
        }
        if (
          !['result', 'done'].includes(update.type) ||
          !('value' in update) ||
          !Array.isArray(update.value?.items) ||
          typeof update.value.nickname !== 'string' ||
          typeof update.value.fetchedAt !== 'string'
        )
          throw Error('查询服务未返回有效回放数据。');
        result = update.value;
        if (update.type === 'result') onUpdate(update);
        else done = true;
      }
    }
    decoder.decode();
    if (!done || !result || buffer.trim())
      throw Error('查询连接中断，已显示的战绩仍可查看，请重新查询。');
    return result;
  } finally {
    await reader.cancel();
  }
}
