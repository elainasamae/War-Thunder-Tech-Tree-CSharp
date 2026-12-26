import { useEffect, useState } from 'react';
import type { TankDoc } from './engine';
import type { DamageMesh, Geometry } from './model';

const emptyIndex = new Set<string>();
interface Files { id: string; data?: Geometry; mesh?: DamageMesh; doc?: TankDoc }

async function read<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]) });
  if (!response.ok) throw Error(String(response.status));
  return response.json();
}

export function useGroundModelFiles(id: string, docUrl?: string, root = '/shot/rollback-20261111') {
  const [index, setIndex] = useState<Set<string>>();
  const [indexFailed, setIndexFailed] = useState(false);
  const [indexAttempt, setIndexAttempt] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [files, setFiles] = useState<Files>();
  useEffect(() => {
    const controller = new AbortController();
    setIndexFailed(false);
    read<{ vehicles: string[] }>(root + '/geometry/index.json', controller.signal)
      .then(value => {
        if (!Array.isArray(value?.vehicles) || value.vehicles.some(id => typeof id !== 'string')) throw Error();
        if (!controller.signal.aborted) setIndex(new Set(value.vehicles));
      })
      .catch(() => { if (!controller.signal.aborted) setIndexFailed(true); });
    return () => controller.abort();
  }, [indexAttempt, root]);
  useEffect(() => {
    setFiles(undefined);
    if (!index?.has(id)) return;
    const controller = new AbortController();
    const { signal } = controller;
    const key = encodeURIComponent(id) + '.json';
    Promise.all([
      read<Geometry>(root + '/geometry/' + key, signal).catch(() => undefined),
      read<DamageMesh>(root + '/mesh/' + key, signal).catch(() => undefined),
      docUrl ? read<TankDoc>(docUrl, signal).catch(() => undefined) : undefined,
    ]).then(([data, mesh, doc]) => {
      if (signal.aborted) return;
      // Partial files are independent. An unusable mesh must still allow the existing retry path.
      const geometry = data?.zones && Array.isArray(data.layout) &&
        Array.isArray(data.hull?.min) && Array.isArray(data.hull.max) ? data : undefined;
      const usable = Array.isArray(mesh?.parts) && mesh.parts.length > 0 &&
        mesh.parts.every(part => typeof part?.n === 'string' && Array.isArray(part.v) && Array.isArray(part.i));
      setFiles({ id, data: geometry, mesh: usable ? mesh : undefined, doc });
    });
    return () => controller.abort();
  }, [id, index, docUrl, attempt, root]);
  return {
    index: index ?? emptyIndex, files: files?.id === id ? files : undefined,
    indexFailed, indexed: !!index,
    retry: () => indexFailed ? setIndexAttempt(n => n + 1) : setAttempt(n => n + 1),
  };
}
