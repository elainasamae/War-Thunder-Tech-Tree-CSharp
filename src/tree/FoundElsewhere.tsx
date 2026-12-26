import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { searchMatcher } from '../shared/search-key';
import { uiText } from '../shared/site-language';
import { replayCountries } from '../replays/countries';
import { battleRatingLabel } from './battleRatings';
import { loadTree, vehicleName } from './data';
import { normalizeMode } from './modes';
import type { Country, Mode, NameIndex, TreeData, Vehicle, VehicleType } from './types';

export interface FoundVehicle {
  country: string;
  type: VehicleType;
  vehicle: Vehicle;
}
interface Props {
  query: string;
  countries: Country[];
  country: string;
  type: VehicleType;
  mode: Mode;
  names: NameIndex;
  chinese: boolean;
  onOpen: (found: FoundVehicle) => void;
  /** What stands here when no tree has a match. */
  children: ReactNode;
}

/** The open tree has no match: the vehicles of all the others that the search finds, each with the flag of its nation. */
export default function FoundElsewhere(props: Props) {
  const { query, countries, country, type, mode, names, chinese, onOpen, children } = props;
  const [trees, setTrees] = useState<TreeData[]>([]);
  const [loaded, setLoaded] = useState(false);
  // The names of all vehicles are on the page already: the other trees (250 kB together) load only for a name that exists.
  const known = useMemo(() => {
    const matches = searchMatcher(query);
    return (
      query.trim() !== '' &&
      Object.keys(names.vehicles).some((id) => matches(names.english?.[id], names.vehicles[id], id))
    );
  }, [query, names]);
  useEffect(() => {
    if (!known || loaded) return;
    let alive = true;
    const load = async (wanted: (branch: VehicleType) => boolean) => {
      const requests = countries.flatMap(({ code, types }) =>
        (Object.keys(types ?? { ground: 1 }) as VehicleType[])
          .filter(wanted)
          .map((branch) => loadTree(code, branch)),
      );
      const results = await Promise.allSettled(requests);
      return results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
    };
    // Not for every letter of a name that is still being typed. This branch first, the others follow below it.
    const wait = setTimeout(async () => {
      const first = await load((branch) => branch === type);
      if (!alive) return;
      setTrees(first);
      const others = await load((branch) => branch !== type);
      if (!alive) return;
      setTrees([...first, ...others]);
      setLoaded(true);
    }, 250);
    return () => {
      alive = false;
      clearTimeout(wait);
    };
  }, [known, loaded, countries, type]);
  const found = useMemo(() => {
    if (!known) return [];
    const matches = searchMatcher(query);
    // This branch first, in each branch this nation, else as the flags stand.
    const place = (tree: TreeData) =>
      (tree.vehicle_type === type ? 0 : 2) + (tree.country_code === country ? 0 : 1);
    return [...trees]
      .sort((a, b) => place(a) - place(b))
      .flatMap((tree) =>
        tree.vehicles
          .filter((vehicle) =>
            matches(vehicle.vehicle, names.vehicles[vehicle.unit_id], vehicle.unit_id),
          )
          .map((vehicle) => ({ country: tree.country_code, type: tree.vehicle_type, vehicle })),
      );
  }, [known, trees, query, names, country, type]);
  if (known && !found.length && !loaded)
    return (
      <div className="empty-state">
        <span className="spinner" />
      </div>
    );
  if (!found.length) return children;
  return (
    <ul className="found-elsewhere">
      {found.map((item) => {
        const nation = uiText(countries.find(({ code }) => code === item.country)?.name ?? '');
        return (
          <li key={item.vehicle.unit_id}>
            <button type="button" onClick={() => onOpen(item)}>
              <img
                src={replayCountries[item.country]?.flag}
                alt={nation}
                title={nation}
                draggable={false}
              />
              <span className="wt-vehicle-name">
                {uiText(vehicleName(item.vehicle, names, chinese))}
              </span>
              <b>{uiText(battleRatingLabel(item.vehicle, normalizeMode(mode, item.type)))}</b>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
