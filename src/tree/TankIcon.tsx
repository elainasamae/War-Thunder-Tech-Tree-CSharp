import { createLucideIcon } from 'lucide-react';

// Lucide has no tank; this one follows its 24px grid, 2px round strokes.
export const Tank = createLucideIcon('tank', [
  ['rect', { x: '2', y: '14', width: '20', height: '6', rx: '3', key: 'tracks' }],
  ['path', { d: 'M5 14l1.5-3.5h11L19 14', key: 'hull' }],
  ['path', { d: 'M8.5 10.5V8.2a1 1 0 0 1 1-1.2h4.5l1.5 3.5', key: 'turret' }],
  ['path', { d: 'M14.5 8.5H22', key: 'barrel' }],
  ['circle', { cx: '7', cy: '17', r: '1', key: 'wheel-1' }],
  ['circle', { cx: '12', cy: '17', r: '1', key: 'wheel-2' }],
  ['circle', { cx: '17', cy: '17', r: '1', key: 'wheel-3' }],
]);
