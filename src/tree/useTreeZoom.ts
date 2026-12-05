import { useLayoutEffect, useRef, type RefObject } from 'react';
import { flushSync } from 'react-dom';

export const MIN_TREE_ZOOM = 0.3;
export const MAX_TREE_ZOOM = 1.4;
const clamp = (value: number) => Math.min(MAX_TREE_ZOOM, Math.max(MIN_TREE_ZOOM, value));

// Keep the touched content beneath the gesture centre as the scrollable canvas resizes.
export function useTreeZoom(
  viewport: RefObject<HTMLDivElement | null>,
  zoom: number,
  onZoom: (value: number) => void,
) {
  const current = useRef({ zoom, onZoom });
  useLayoutEffect(() => {
    current.current = { zoom, onZoom };
  }, [zoom, onZoom]);
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    let pinch: { distance: number; zoom: number; x: number; y: number } | null = null;
    let claimed = false;
    let blockClickUntil = 0;
    const canvas = () => element.querySelector<HTMLElement>('.tree-canvas');
    const local = (x: number, y: number) => {
      const bounds = element.getBoundingClientRect();
      return { x: x - bounds.left - element.clientLeft, y: y - bounds.top - element.clientTop };
    };
    const anchor = (x: number, y: number) => {
      const surface = canvas();
      if (!surface) return null;
      const size = surface.getBoundingClientRect();
      const point = local(x, y);
      return {
        x: (element.scrollLeft + point.x) / size.width,
        y: (element.scrollTop + point.y) / size.height,
      };
    };
    const apply = (value: number, x: number, y: number, origin: { x: number; y: number }) => {
      const next = clamp(value);
      if (next !== current.current.zoom) flushSync(() => current.current.onZoom(next));
      const size = canvas()?.getBoundingClientRect();
      if (!size) return;
      const point = local(x, y);
      element.scrollLeft = origin.x * size.width - point.x;
      element.scrollTop = origin.y * size.height - point.y;
    };
    const touches = (event: TouchEvent) =>
      Array.from(event.touches).filter((touch) => element.contains(touch.target as Node));
    const geometry = (points: Touch[]) => ({
      distance: Math.hypot(
        points[1].clientX - points[0].clientX,
        points[1].clientY - points[0].clientY,
      ),
      x: (points[0].clientX + points[1].clientX) / 2,
      y: (points[0].clientY + points[1].clientY) / 2,
    });
    const start = (event: TouchEvent) => {
      const points = touches(event);
      if (points.length !== 2) {
        pinch = null;
        if (!claimed && points.length === 1) blockClickUntil = 0;
        return;
      }
      const point = geometry(points);
      const origin = anchor(point.x, point.y);
      if (!origin || point.distance < 1) return;
      pinch = { ...origin, distance: point.distance, zoom: current.current.zoom };
      claimed = true;
      blockClickUntil = Infinity;
      if (event.cancelable) event.preventDefault();
    };
    const move = (event: TouchEvent) => {
      if (!claimed) return; // One finger retains native scrolling.
      if (event.cancelable) event.preventDefault();
      const points = touches(event);
      if (points.length !== 2 || !pinch) return;
      const point = geometry(points);
      apply((pinch.zoom * point.distance) / pinch.distance, point.x, point.y, pinch);
    };
    const end = (event: TouchEvent) => {
      if (!claimed) return;
      if (event.cancelable) event.preventDefault();
      pinch = null;
      if (touches(event).length === 2) start(event);
      if (event.touches.length === 0 || event.type === 'touchcancel') {
        claimed = false;
        blockClickUntil = Date.now() + 400;
      }
    };
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return; // Trackpad pinch; ordinary wheels still scroll.
      const origin = anchor(event.clientX, event.clientY);
      if (!origin) return;
      if (event.cancelable) event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientHeight : 1;
      apply(
        current.current.zoom * Math.exp(-event.deltaY * unit * 0.002),
        event.clientX,
        event.clientY,
        origin,
      );
    };
    const click = (event: Event) => {
      if (Date.now() >= blockClickUntil) return;
      event.preventDefault();
      event.stopPropagation();
    };
    element.addEventListener('touchstart', start, { passive: false });
    element.addEventListener('touchmove', move, { passive: false });
    element.addEventListener('touchend', end, { passive: false });
    element.addEventListener('touchcancel', end, { passive: false });
    element.addEventListener('wheel', wheel, { passive: false });
    element.addEventListener('click', click, true);
    element.addEventListener('contextmenu', click, true);
    return () => {
      element.removeEventListener('touchstart', start);
      element.removeEventListener('touchmove', move);
      element.removeEventListener('touchend', end);
      element.removeEventListener('touchcancel', end);
      element.removeEventListener('wheel', wheel);
      element.removeEventListener('click', click, true);
      element.removeEventListener('contextmenu', click, true);
    };
  }, [viewport]);
}
