import type { PointerEvent } from 'react';

/** Where the days are in a drawing. In `bands` each one has a column; otherwise the first and the last are on the edges. */
interface Plot { count: number; start: number; end: number; bands?: boolean }

/** Finds the day under the pointer, by mouse or by touch. Null gives the choice back. */
export function scrubProps({ count, start, end, bands = false }: Plot, onActive: (index: number | null) => void) {
  const scrub = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left - start) / Math.max(1, box.width - start - end)));
    onActive(bands ? Math.min(count - 1, Math.floor(ratio * count)) : Math.round(ratio * (count - 1)));
  };
  return {
    onPointerDown: scrub,
    onPointerMove: scrub,
    // By touch the chosen day stays; when the gesture became a scroll, it goes back to the last one.
    onPointerLeave: (event: PointerEvent) => { if (event.pointerType === 'mouse') onActive(null); },
    onPointerCancel: () => onActive(null),
  };
}
