import { uiText } from './site-language';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadNames } from '../tree/data';
import type { NameIndex } from '../tree/types';
import { chineseVehicleNames, vehicleNameLanguageKey } from './site-language';

/** For a tooltip of the browser, which has no font for the game's marks: "◍T-80U-E1" → "T-80U-E1". */
export const withoutMark = (name: string) => name.replace(/^[\u22c4-\u22f1\u2409-\u2422\u2509-\u25ee\u2622\uf059]+/u, '');

export function vehicleDisplayNames(index: NameIndex | null, chinese: boolean) {
  function lookup(table: Record<string, string> | undefined, id: string) {
    return table && Object.hasOwn(table, id) ? table[id] : '';
  }
  return {
    label(id: string | undefined, fallback: string) {
      const key = id?.toLowerCase() ?? '';
      return (chinese && lookup(index?.vehicles, key)) || lookup(index?.english, key) || fallback;
    },
    searchNames(id: string, fallback: string) {
      const key = id.toLowerCase();
      return [fallback, lookup(index?.vehicles, key), lookup(index?.english, key), id].join(' ');
    },
    // A datalist selection can contain an insignia absent from an old scoreboard.
    // Send the unit ID for an exact, unambiguous name; leave partial searches to the API.
    replayFilter(text: string) {
      if (!index || !text) return text;
      const ids = new Set<string>();
      for (const table of [index.vehicles, index.english ?? {}])
        for (const [id, name] of Object.entries(table)) if (name === text) ids.add(id);
      return ids.size === 1 ? [...ids][0] : text;
    },
  };
}

const VehicleNames = createContext(vehicleDisplayNames(null, true));
export const useVehicleNames = () => useContext(VehicleNames);

export function VehicleNamesProvider({ children }: { children: ReactNode }) {
  const [index, setIndex] = useState<NameIndex | null>(null);
  const [chinese, setChinese] = useState(chineseVehicleNames);
  useEffect(() => {
    let mounted = true;
    const refresh = () => {
      setChinese(chineseVehicleNames());
      void loadNames().then(data => { if (mounted) setIndex(data); }).catch(() => {});
    };
    const settingsChanged = (event: StorageEvent) => {
      if (event.key === vehicleNameLanguageKey || event.key === null) setChinese(chineseVehicleNames());
    };
    const languageChanged = (event: Event) => setChinese((event as CustomEvent<boolean>).detail);
    refresh();
    window.addEventListener('pageshow', refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('storage', settingsChanged);
    window.addEventListener('wt-name-language', languageChanged);
    return () => {
      mounted = false;
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('online', refresh);
      window.removeEventListener('storage', settingsChanged);
      window.removeEventListener('wt-name-language', languageChanged);
    };
  }, []);
  const names = useMemo(() => vehicleDisplayNames(index, chinese), [index, chinese]);
  return <VehicleNames.Provider value={names}>{uiText(children)}</VehicleNames.Provider>;
}
