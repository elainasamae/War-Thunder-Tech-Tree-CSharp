/** Missiles compared at once (user, 2026-12-24). Their colours are --flight-0 … 9 in workbench-theme.css. */
export const MISSILE_LIMIT = 10;

export const flightColor = (slot: number) => `var(--flight-${slot})`;

/** A missile keeps its colour while others come and go: a new one takes the first free place. */
export function flightSlots(before: Readonly<Record<string, number>>, ids: readonly string[]) {
  const slots: Record<string, number> = {};
  for (const id of ids) if (Object.hasOwn(before, id)) slots[id] = before[id];
  const taken = new Set(Object.values(slots));
  for (const id of ids) {
    if (Object.hasOwn(slots, id)) continue;
    let free = 0;
    while (taken.has(free)) free++;
    taken.add(free);
    slots[id] = free;
  }
  return slots;
}
