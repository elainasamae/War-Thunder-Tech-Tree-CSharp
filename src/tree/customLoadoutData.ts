import { readJson } from './data';
import type { CustomLoadoutData } from './customLoadoutTypes';

interface CustomLoadoutIndex {
  version: number;
  vehicles: Record<string, { url: string }>;
}

/** The catalog stays small; only the selected aircraft's immutable rules are downloaded. */
export async function loadCustomLoadout(unitId: string): Promise<CustomLoadoutData | null> {
  const index = await readJson<CustomLoadoutIndex>('custom-loadouts/index.json');
  if (index.version !== 1 || !index.vehicles) throw new Error('自定义挂载数据版本不受支持');
  const url = index.vehicles[unitId]?.url;
  if (!url) return null;
  const file = url.replace(/^\//, '');
  if (!/^custom-loadouts\/[\w-]+-[a-f0-9]{16,64}\.json$/.test(file)) throw new Error('自定义挂载数据路径无效');
  const data = await readJson<CustomLoadoutData>(file);
  if (data.schema !== 1 || data.unit_id !== unitId || !Array.isArray(data.slots)) throw new Error('自定义挂载数据不匹配');
  return data;
}
