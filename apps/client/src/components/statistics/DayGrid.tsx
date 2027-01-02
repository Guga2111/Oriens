import { useEffect, useMemo, useRef, type KeyboardEvent, type ReactElement } from 'react';
import { addDays, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { calendarWeeks, dateKey, fullDate } from '@/lib/statistics';
import { productDate } from '@/lib/product-time';
import { cn } from '@/lib/utils';
import type { Interval } from '@/types/statistics';

/**
 * A year of days in columns of weeks, with one stop of Tab: the arrows go through the days, and Home and End through the
 * week. The days outside the period and the ones to come are drawn without a control.
 */
export function DayGrid({ period, today, label, focused, selected, describe, toneOf, onFocusDay, onSelect, onPointDay, wrap }: {
  period: Interval; today: string; label: string;
  /** The day that Tab stops on. */
  focused: string;
  selected: string | null;
  /** The day in words, for its accessible name. */
  describe: (date: string) => string;
  /** The `activity-*` classes of the day. */
  toneOf: (date: string) => string;
  onFocusDay: (date: string) => void;
  onSelect: (date: string, cell: HTMLElement) => void;
  onPointDay?: (date: string) => void;
  /** Puts something around the cell, such as a tooltip. */
  wrap?: (date: string, cell: ReactElement) => ReactElement;
}) {
  const weeks = useMemo(() => calendarWeeks(period), [period]);
  const scroll = useRef<HTMLDivElement>(null);
  const inside = (date: string) => date >= period.startDate && date <= period.endDate;
  useEffect(() => { if (scroll.current) scroll.current.scrollLeft = scroll.current.scrollWidth; }, [period.endDate]);

  function move(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const shifts: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
    const weekday = (productDate(date).getDay() + 6) % 7;
    const shift = event.key === 'Home' ? -weekday : event.key === 'End' ? 6 - weekday : shifts[event.key];
    if (shift === undefined) return;
    event.preventDefault();
    const next = dateKey(addDays(productDate(date), shift));
    if (inside(next) && next <= today) { onFocusDay(next); scroll.current?.querySelector<HTMLElement>(`[data-date="${next}"]`)?.focus(); }
  }
  const months = weeks.map((week, index) => {
    const day = week.find(date => inside(date) && date.slice(8) === '01') ?? (index === 0 && week.find(inside));
    // The opening partial month needs enough columns before the next label.
    const shortOpeningMonth = index === 0 && weeks.slice(1, 3).some(next => next.some(date => date.slice(8) === '01'));
    return day && !shortOpeningMonth ? format(productDate(day), 'MMM', { locale: ptBR }) : '';
  });

  return (
    <div ref={scroll} className="activity-scroll" tabIndex={-1}>
      <div className="activity-months" aria-hidden>{months.map((month, index) => <span key={index}>{month}</span>)}</div>
      <div role="grid" aria-label={label} aria-rowcount={7} aria-colcount={weeks.length} className="activity-grid">
        {Array.from({ length: 7 }, (_, weekday) => <div role="row" key={weekday} className="activity-weekday-row">
          <span role="rowheader" className="activity-weekday">{['Seg', '', 'Qua', '', 'Sex', '', 'Dom'][weekday]}</span>
          {weeks.map((week, column) => {
            const date = week[weekday], future = date > today;
            if (!inside(date) || future) return <span key={date} role="gridcell" aria-label={`${fullDate(date)}. ${future ? 'Dia futuro' : 'Fora da janela'}.`} aria-disabled="true" className={cn('activity-cell', future ? 'activity-future' : 'invisible')} />;
            // eslint-disable-next-line no-restricted-syntax -- shadcn-exception: roving-tabindex gridcell of an ARIA grid sized by .activity-cell; Button's padding, min size and variants would break the heatmap
            const cell = <button key={date} type="button" data-date={date} role="gridcell" aria-colindex={column + 1} aria-rowindex={weekday + 1} aria-selected={selected === date} aria-label={describe(date)} tabIndex={focused === date ? 0 : -1}
              className={cn('activity-cell', toneOf(date), selected === date && 'activity-selected')}
              onFocus={() => onFocusDay(date)} onPointerEnter={onPointDay && (() => onPointDay(date))} onKeyDown={event => move(event, date)} onClick={event => onSelect(date, event.currentTarget)} />;
            return wrap ? wrap(date, cell) : cell;
          })}
        </div>)}
      </div>
    </div>
  );
}
