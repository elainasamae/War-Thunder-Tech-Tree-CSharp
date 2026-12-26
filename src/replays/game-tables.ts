// The game tables of the replay code (vehicle classes, nations, names, missile launchers) are built into the
// bundles; the nightly update writes newer ones (tools/update-replay-tables.mjs → /replay-tables.json, and
// /replay-weapons.json for the servers). They are put into the same objects the modules read, so a vehicle added
// by a game patch counts at once, without a new build. What only the older table has stays: older replays name it.
import classes from './unit-classes.json';
import countries from './unit-countries.json';
import missions from './mission-translations.json';

type Table<T = string> = Record<string, T>;
/** /replay-tables.json */
export interface ReplayTables {
  commit: string;
  classes: Table; countries: Table;
  missions: { labels: Table; modes: Table };
}
let applied = '';
/** The datamine commit of the tables in use; empty while they are the built-in ones. */
export const replayTablesCommit = () => applied;

export const isTable = (value: unknown): value is Table => !!value && typeof value === 'object' && !Array.isArray(value)
  && Object.values(value).every((item) => typeof item === 'string');
/** Newer values over the built-in ones; false, and nothing changed, when the file is not what it should be. */
export function applyReplayTables(tables: unknown): boolean {
  const next = tables as Partial<ReplayTables> | null;
  if (!next || typeof next.commit !== 'string' || !isTable(next.classes) || !isTable(next.countries)
    || !isTable(next.missions?.labels) || !isTable(next.missions?.modes)
    // A cut-off or empty table must not count as an update.
    || Object.keys(next.classes).length < Object.keys(classes.units).length * 0.9) return false;
  Object.assign(classes.units, next.classes);
  Object.assign(countries.units, next.countries);
  Object.assign(missions.labels, next.missions!.labels);
  Object.assign(missions.modes, next.missions!.modes);
  applied = next.commit;
  return true;
}

let loading: Promise<boolean> | undefined;
/** Browser pages: loads the tables once; the page stays with the built-in ones when that fails. */
export const loadReplayTables = (load: typeof fetch = fetch): Promise<boolean> =>
  (loading ??= load('/replay-tables.json').then(async (response) => response.ok && applyReplayTables(await response.json())).catch(() => false));
