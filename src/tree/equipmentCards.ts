import type { Json, JsonObject } from './types';

function combined(first: Json | undefined, second: Json | undefined): Json[] | undefined {
  if (!Array.isArray(first) && !Array.isArray(second)) return undefined;
  const values = [...(Array.isArray(first) ? first : []), ...(Array.isArray(second) ? second : [])];
  return [...new Map(values.map((value) => [JSON.stringify(value), value])).values()];
}

/** Show countermeasure capability and its dispenser details together, without changing source data. */
export function equipmentCards(equipment: JsonObject[]): JsonObject[] {
  const capability = equipment.find((entry) => entry.id === 'countermeasures');
  const dispenser = equipment.find((entry) => entry.id === 'countermeasure-dispenser');
  if (!capability || !dispenser) return equipment;
  const modes = combined(capability.modes, dispenser.modes);
  const specs = combined(capability.specs, dispenser.specs);
  const merged: JsonObject = {
    ...capability,
    ...dispenser,
    label: capability.label ?? dispenser.label,
    detailLabel: dispenser.label ?? '',
    present: Boolean(capability.present || dispenser.present),
    ...(modes ? { modes } : {}),
    ...(specs ? { specs } : {}),
  };
  let inserted = false;
  return equipment.flatMap((entry) => {
    if (entry.id !== capability.id && entry.id !== dispenser.id) return [entry];
    if (inserted) return [];
    inserted = true;
    return [merged];
  });
}
