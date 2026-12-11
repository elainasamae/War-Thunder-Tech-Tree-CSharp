import { useEffect, useRef, type PointerEvent, type MouseEvent } from 'react';

// A long press is the touch equivalent of the existing right-click action.
// Movement cancels it so swiping the modification grid never opens a card.
export function useTouchDetails<T>(show: (value: T, anchor: HTMLButtonElement) => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const origin = useRef<[number, number]>([0, 0]);
  const cancel = () => {
    clearTimeout(timer.current);
  };
  useEffect(() => cancel, []);
  return (value: T) => ({
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      cancel();
      held.current = false;
      if (event.pointerType !== 'touch' || !event.isPrimary) return;
      const anchor = event.currentTarget;
      origin.current = [event.clientX, event.clientY];
      timer.current = setTimeout(() => {
        held.current = true;
        show(value, anchor);
      }, 550);
    },
    onPointerMove(event: PointerEvent<HTMLButtonElement>) {
      if (Math.hypot(event.clientX - origin.current[0], event.clientY - origin.current[1]) > 8)
        cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onClickCapture(event: MouseEvent<HTMLButtonElement>) {
      if (held.current) {
        event.preventDefault();
        event.stopPropagation();
        held.current = false;
      }
    },
  });
}
