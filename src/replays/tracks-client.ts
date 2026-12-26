// Browser side of GET /api/replays/track (NDJSON progress, then the result or an error).
import type { ReplayTracks } from './replay-tracks';

export async function fetchReplayTracks(input: string, onProgress: (parts: number) => void, airReplay = false, signal?: AbortSignal): Promise<ReplayTracks> {
  const response = await fetch(`/api/replays/track?replay=${encodeURIComponent(input.trim())}${airReplay ? '&view=air' : ''}`, { signal });
  if (!response.headers.get('Content-Type')?.includes('ndjson') || !response.body) {
    const body = await response.json().catch(() => ({}));
    throw Error(body.error || '回放读取失败，请稍后重试。');
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    buffer += value ?? '';
    const lines = buffer.split('\n');
    buffer = done ? '' : lines.pop()!;
    for (const line of lines) {
      if (!line.trim()) continue;
      const message = JSON.parse(line) as { progress?: number; result?: ReplayTracks; error?: string };
      if (message.error) throw Error(message.error);
      if (message.result) return message.result;
      if (message.progress) onProgress(message.progress);
    }
    if (done) throw Error('回放读取中断，请稍后重试。');
  }
}
