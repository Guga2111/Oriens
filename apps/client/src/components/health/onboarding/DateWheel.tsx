import { useId, useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { getDaysInMonth } from 'date-fns';
import { FieldNote } from '@/components/health/onboarding/fields';
import { Label } from '@/components/ui/label';
import { prefersReducedMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';

const ROW = 36;
const VISIBLE_ROWS = 5;
const PAGE = 5;
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** Where the wheel starts, near the middle of the ages. */
const START = '1995-06-15';

const pad = (value: number) => String(value).padStart(2, '0');
type WheelItem = { value: number; text: string };

interface WheelProps {
  label: string;
  items: WheelItem[];
  value: number;
  invalid: boolean;
  describedBy?: string;
  onValue: (value: number) => void;
}

/** One column: it turns by touch, wheel, drag, click or keyboard. */
function Wheel({ label, items, value, invalid, describedBy, onValue }: WheelProps) {
  const ref = useRef<HTMLDivElement>(null);
  /** The row in the middle, so a value that came from the wheel does not move it again. */
  const shown = useRef(-1);
  const drag = useRef<{ y: number; top: number; moved: boolean } | null>(null);
  const index = Math.max(0, items.findIndex(item => item.value === value));
  const values = items.map(item => item.value);
  const clamp = (row: number) => Math.min(items.length - 1, Math.max(0, row));

  useLayoutEffect(() => {
    if (!ref.current || shown.current === index) return;
    shown.current = index;
    ref.current.scrollTop = index * ROW;
  }, [index]);

  const handleScroll = () => {
    if (!ref.current) return;
    const next = clamp(Math.round(ref.current.scrollTop / ROW));
    if (next === shown.current) return;
    shown.current = next;
    onValue(items[next].value);
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    const row = { ArrowUp: index - 1, ArrowDown: index + 1, PageUp: index - PAGE, PageDown: index + PAGE, Home: 0, End: items.length - 1 }[event.key];
    // Enter confirms the date in view, as a click on the middle row does.
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onValue(value);
    }
    if (row === undefined) return;
    event.preventDefault();
    onValue(items[clamp(row)].value);
  };
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { y: event.clientY, top: event.currentTarget.scrollTop, moved: false };
  };
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || !event.buttons) return;
    const distance = event.clientY - drag.current.y;
    if (Math.abs(distance) > 4) drag.current.moved = true;
    if (!drag.current.moved) return;
    // Snapping fights the drag; it comes back on release.
    event.currentTarget.style.scrollSnapType = 'none';
    event.currentTarget.scrollTop = drag.current.top - distance;
  };
  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => { event.currentTarget.style.scrollSnapType = ''; };
  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    const moved = drag.current?.moved;
    drag.current = null;
    if (moved) return;
    const box = event.currentTarget.getBoundingClientRect();
    const next = clamp(index + Math.round((event.clientY - box.top - box.height / 2) / ROW));
    if (next === index) onValue(value);
    else event.currentTarget.scrollTo({ top: next * ROW, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  return (
    <div
      ref={ref}
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={Math.min(...values)}
      aria-valuemax={Math.max(...values)}
      aria-valuetext={items[index].text}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      onScroll={handleScroll}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onClick={handleClick}
      style={{ height: ROW * VISIBLE_ROWS, paddingBlock: (ROW * (VISIBLE_ROWS - 1)) / 2 }}
      className="relative cursor-grab touch-pan-y snap-y snap-mandatory select-none overflow-y-auto overscroll-contain rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:cursor-grabbing"
    >
      {items.map((item, row) => (
        <div
          key={item.value}
          aria-hidden
          style={{ height: ROW }}
          className={cn(
            'flex snap-center items-center justify-center text-sm tabular-nums',
            row === index ? 'text-base font-semibold text-foreground' : 'text-muted-foreground',
            Math.abs(row - index) === 1 && 'opacity-70',
            Math.abs(row - index) > 1 && 'scale-90 opacity-40',
          )}
        >
          {item.text}
        </div>
      ))}
    </div>
  );
}

const range = (from: number, to: number) => Array.from({ length: Math.abs(to - from) + 1 }, (_, index) => from + index * Math.sign(to - from || 1));

/** A date in three wheels. The value is `yyyy-MM-dd`, empty until the person moves a wheel or confirms the date in view. */
export function DateWheel({ label, value, years, summary, error, onValue }: {
  label: string; value: string; years: { from: number; to: number }; summary?: string; error?: string; onValue: (value: string) => void;
}) {
  const id = useId();
  const [year, month, day] = (value || START).split('-').map(Number);
  const daysOf = (y: number, m: number) => getDaysInMonth(new Date(y, m - 1));
  // A day that the new month does not have becomes its last one.
  const emit = (y: number, m: number, d: number) => onValue(`${y}-${pad(m)}-${pad(Math.min(d, daysOf(y, m)))}`);
  const shared = { invalid: Boolean(error), describedBy: error ? `${id}-note` : undefined };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <Label asChild><span id={id}>{label}</span></Label>
        <span role="status" className="text-sm font-medium tabular-nums">{summary}</span>
      </div>
      {/* Dragging here turns the wheel; it does not close the drawer. */}
      <div role="group" aria-labelledby={id} data-vaul-no-drag=""
        className={cn('relative grid grid-cols-[1fr_1.6fr_1.2fr] rounded-lg border px-2', error ? 'border-now' : 'border-input')}>
        <div aria-hidden style={{ height: ROW }} className="pointer-events-none absolute inset-x-2 top-1/2 -translate-y-1/2 rounded-md bg-muted" />
        <Wheel label="Dia" value={day} items={range(1, daysOf(year, month)).map(item => ({ value: item, text: String(item) }))} onValue={next => emit(year, month, next)} {...shared} />
        <Wheel label="Mês" value={month} items={MONTHS.map((text, index) => ({ value: index + 1, text }))} onValue={next => emit(year, next, day)} {...shared} />
        <Wheel label="Ano" value={year} items={range(years.to, years.from).map(item => ({ value: item, text: String(item) }))} onValue={next => emit(next, month, day)} {...shared} />
      </div>
      <FieldNote id={`${id}-note`} error={error} />
    </div>
  );
}
