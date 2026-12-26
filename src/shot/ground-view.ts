import type { InspectionMode } from './inspectionScene';

export function readGroundView(): InspectionMode | 'exterior' {
  const value = new URLSearchParams(location.search).get('groundView');
  return value === 'armor' || value === 'interior' ? value : 'exterior';
}

export function saveGroundView(view: ReturnType<typeof readGroundView>) {
  const url = new URL(location.href);
  if (view === 'exterior') url.searchParams.delete('groundView');
  else url.searchParams.set('groundView', view);
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}
