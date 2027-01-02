import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { MAX_KG, MIN_KG, clampKg, formatKg } from '@/lib/health';

/** The width of 0.1 kg. */
const MARK = 10;
/** How long without a scroll until the ruler rests on a mark. */
const SETTLE_MS = 140;
const LABELS = Array.from({ length: MAX_KG - MIN_KG + 1 }, (_, index) => MIN_KG + index);
const STEPS: Record<string, number> = { ArrowLeft: -0.1, ArrowDown: -0.1, ArrowRight: 0.1, ArrowUp: 0.1, PageDown: -1, PageUp: 1 };

const positionOf = (kg: number) => Math.round((kg - MIN_KG) * 10) * MARK;
const lines = (every: number, height: number, token: string, width: number) =>
  `linear-gradient(90deg, hsl(var(${token})) 0 ${width}px, transparent 0) 0 0 / ${every}px ${height}px repeat-x`;
const MARKS = [
  lines(MARK * 10, 32, '--foreground', 2), lines(MARK * 5, 22, '--muted-foreground', 2), lines(MARK, 14, '--input', 1),
].join(', ');

interface WeightRulerProps {
  /** Null while what is typed is not a valid weight. */
  kg: number | null;
  /** Where the ruler rests while there is no valid weight. */
  restKg: number;
  onChange: (kg: number) => void;
}

/** The ruler of a scale: the pointer stays and the marks run under it, by drag, touch, wheel or keyboard. */
export function WeightRuler({ kg, restKg, onChange }: WeightRulerProps) {
  const ref = useRef<HTMLDivElement>(null);
  /** The mark under the pointer, so a value that came from the ruler does not move it again. */
  const shown = useRef<number | null>(null);
  const settle = useRef(0);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const value = kg ?? restKg;

  useLayoutEffect(() => {
    const mark = clampKg(value);
    if (!ref.current || shown.current === mark) return;
    shown.current = mark;
    ref.current.scrollLeft = positionOf(mark);
  }, [value]);

  useEffect(() => () => window.clearTimeout(settle.current), []);

  const handleScroll = () => {
    const ruler = ref.current;
    if (!ruler) return;
    const next = clampKg(MIN_KG + Math.round(ruler.scrollLeft / MARK) / 10);
    if (next !== shown.current) {
      shown.current = next;
      onChange(next);
    }
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      if (!drag.current) ruler.scrollLeft = positionOf(next);
    }, SETTLE_MS);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (step === undefined) return;
    event.preventDefault();
    onChange(clampKg(value + step));
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Touch already scrolls the ruler by itself.
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft };
  };
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current && event.buttons) event.currentTarget.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
  };
  const handlePointerEnd = () => {
    if (!drag.current) return;
    drag.current = null;
    handleScroll();
  };

  return (
    // Dragging here turns the ruler; it does not close the drawer.
    <div className="relative w-full" data-vaul-no-drag="">
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label="Régua de peso"
        aria-valuemin={MIN_KG}
        aria-valuemax={MAX_KG}
        aria-valuenow={value}
        aria-valuetext={`${formatKg(value)} kg`}
        onScroll={handleScroll}
        onKeyDown={handleKeyDown}
        onWheel={event => {
          if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) event.currentTarget.scrollLeft += Math.sign(event.deltaY) * MARK;
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="peer flex h-16 cursor-grab touch-pan-x select-none overflow-x-auto overscroll-contain rounded-lg [mask-image:linear-gradient(90deg,transparent,black_22%,black_78%,transparent)] focus:outline-none active:cursor-grabbing"
      >
        <span className="w-1/2 shrink-0" aria-hidden />
        <div className="relative h-full shrink-0" style={{ width: positionOf(MAX_KG) + 2, background: MARKS }} aria-hidden>
          {LABELS.map(label => (
            <span key={label} style={{ left: positionOf(label) }} className="absolute top-10 -translate-x-1/2 text-xs tabular-nums text-muted-foreground">
              {label}
            </span>
          ))}
        </div>
        <span className="w-1/2 shrink-0" aria-hidden />
      </div>
      <span aria-hidden className="pointer-events-none absolute -top-1.5 left-1/2 h-10 w-1 -translate-x-1/2 rounded-full bg-primary ring-2 ring-card peer-focus-visible:ring-4 peer-focus-visible:ring-ring" />
    </div>
  );
}
