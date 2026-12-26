import type { Intersection, Object3D } from 'three';

/** A modification that changes what the vehicle looks like, under its name in the game. */
export type Refit = { id: string; name: string };
/** More than three of them on one vehicle do not occur (build-paint-armor.mjs). */
const WAYS = 8,
  EVERY = (1 << WAYS) - 1;

/** One bit for each way to fit the vehicle out; the bit's number says which modifications are fitted. */
export function setupOf(fitted: boolean[]) {
  return 1 << fitted.reduce((way, on, i) => way | (+on << i), 0);
}
/** The same setup with one modification fitted or removed. */
export function toggled(setup: number, refit: number) {
  return 1 << ((31 - Math.clz32(setup)) ^ (1 << refit));
}

/** A digit for each modification: 0 always there, 1 only without it, 2 only with it. */
function groupOf(node: Object3D): string {
  for (let parent: Object3D | null = node; parent; parent = parent.parent)
    if (parent.userData.paintGroup) return parent.userData.paintGroup;
  return '';
}
/** All setups in which something is on the vehicle. */
export function setupMask(node: Object3D): number {
  const group = groupOf(node);
  let mask = EVERY;
  for (let way = 0; way < WAYS; way++)
    for (let i = 0; i < group.length; i++)
      if (group[i] !== '0' && (group[i] === '2') !== !!((way >> i) & 1)) mask &= ~(1 << way);
  return mask;
}
/** The modifications that bring something along, one bit each. */
export function refitMask(node: Object3D): number {
  return [...groupOf(node)].reduce((mask, role, i) => mask | (+(role === '2') << i), 0);
}
/** The lock for all that a modification brings along; brush.ts numbers the other locks from -1 downwards. */
export const REFIT_LOCK = -1000;

export type SurfaceState = { setup: number; visibleIn: number; mountedIn: number };

// Raycaster includes invisible meshes. Evaluate all configurations from the same
// viewing direction so a hidden part can't intercept the current paint stroke.
export function pickSurface(hits: Intersection[], setup: number) {
  let blocked = 0;
  for (const hit of hits) {
    const mountedIn = setupMask(hit.object);
    if (mountedIn & setup) {
      const surface: SurfaceState = { setup, mountedIn, visibleIn: mountedIn & ~blocked };
      return { hit, surface };
    }
    blocked |= mountedIn;
  }
}
