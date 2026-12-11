import { useEffect, useState } from 'react';
import type { TankDoc } from './engine';
import type { DamageMesh, Geometry } from './model';

const root = '/shot/rollback-20261111';
const emptyIndex = new Set<string>();
interface Files { id: string; data?: Geometry; mesh?: DamageMesh; doc?: TankDoc }

async function read<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error(String(response.status));
  return response.json();
}

export function useGroundModelFiles(id: string, docUrl?: string) {
  const [index, setIndex] = useState<Set<string>>();
  const [indexFailed, setIndexFailed] = useState(false);
  const [indexAttempt, setIndexAttempt] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [files, setFiles] = useState<Files>();
  useEffect(() => {
    const controller = new AbortController();
    setIndexFailed(false);
    read<{ vehicles: string[] }>(root + '/geometry/index.json', controller.signal)
      .then(value => { if (!controller.signal.aborted) setIndex(new Set(value.vehicles)); })
      .catch(() => { if (!controller.signal.aborted) setIndexFailed(true); });
    return () => controller.abort();
  }, [indexAttempt]);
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
    ]).then(([data, mesh, doc]) => { if (!signal.aborted) setFiles({ id, data, mesh, doc }); });
    return () => controller.abort();
  }, [id, index, docUrl, attempt]);
  return {
    index: index ?? emptyIndex, files: files?.id === id ? files : undefined,
    indexFailed, indexed: !!index,
    retry: () => indexFailed ? setIndexAttempt(n => n + 1) : setAttempt(n => n + 1),
  };
}
