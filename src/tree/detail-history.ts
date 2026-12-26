import type { Mode, Vehicle, VehicleType } from './types';

type Branch = { country: string; type: VehicleType; mode: Mode };

// A branch change replaces the current tree. An opened card sits one step above it.
export function writeTreeAddress(branch: Branch, vehicle: string | null) {
  const url = new URL(location.href);
  const { country, type, mode } = branch;
  if (!vehicle && history.state?.treeDetail) {
    // Close, Esc and planning from the card should consume the same step as Back.
    history.back();
    return;
  }
  const opening = vehicle && !url.searchParams.has('vehicle');
  const shown = { country, type, mode: mode === 'rb' ? null : mode, vehicle };
  for (const [key, value] of Object.entries(shown)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  const state = { ...history.state, treeBranch: branch };
  if (opening) history.pushState({ ...state, treeDetail: true }, '', url);
  else if (url.href !== location.href || !history.state?.treeBranch) history.replaceState(state, '', url);
}

export function followTreeAddress(
  country: string, type: VehicleType, vehicles: Vehicle[] | undefined,
  pending: { current: string | null }, show: (v: Vehicle | null) => void,
  setCountry: (value: string) => void, setType: (value: VehicleType) => void, setMode: (value: Mode) => void,
) {
  const restore = () => {
    const branch: Branch | undefined = history.state?.treeBranch;
    if (!branch) return;
    const id = new URL(location.href).searchParams.get('vehicle');
    setMode(branch.mode);
    if (!vehicles || branch.country !== country || branch.type !== type) {
      pending.current = id;
      show(null);
      setCountry(branch.country);
      setType(branch.type);
    } else {
      pending.current = null;
      show(vehicles.find(item => item.unit_id === id) ?? null);
    }
  };
  window.addEventListener('popstate', restore);
  return () => window.removeEventListener('popstate', restore);
}
