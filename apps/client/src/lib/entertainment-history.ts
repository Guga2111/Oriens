import { addDays, format } from 'date-fns';
import { productDate } from '@/lib/product-time';
import type { HistoryRecord, MediaType } from '@/types/entertainment';
import { MEDIA_TYPES, oneOf } from './entertainment';
import { capitalize, recordText } from './entertainment-summary';

export type HistoryPeriod = '7' | '30' | 'year' | 'all';

export const HISTORY_PERIODS: readonly (readonly [HistoryPeriod, string])[] = [
  ['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['year', 'Este ano'], ['all', 'Todo o histórico'],
];

export interface HistoryState {
  period: HistoryPeriod;
  /** One type, or every type when null. */
  type: MediaType | null;
  query: string;
}

export const DEFAULT_HISTORY_PERIOD: HistoryPeriod = '30';

/** Reads the Histórico from the URL; anything unknown falls back to the last 30 days of every type. */
export function historyStateFromParams(params: URLSearchParams): HistoryState {
  const type = params.get('type');
  return {
    period: oneOf(HISTORY_PERIODS.map(([value]) => value), params.get('period'), DEFAULT_HISTORY_PERIOD),
    type: MEDIA_TYPES.find(value => value === type) ?? null,
    query: (params.get('q') ?? '').trim(),
  };
}

/** Writes only what differs from the default diary. */
export function historyStateToParams(state: HistoryState) {
  const params = new URLSearchParams();
  if (state.period !== DEFAULT_HISTORY_PERIOD) params.set('period', state.period);
  if (state.type) params.set('type', state.type);
  if (state.query) params.set('q', state.query);
  return params;
}

export const activeHistoryFilterCount = (state: HistoryState) =>
  Number(state.period !== DEFAULT_HISTORY_PERIOD) + Number(state.type !== null);

/** The API query, with the period resolved on the product's today: the last 7 or 30 days include today. */
export function historyApiParams(state: HistoryState, today: string) {
  const params = new URLSearchParams();
  if (state.period === 'year') params.set('from', `${today.slice(0, 4)}-01-01`);
  else if (state.period !== 'all') params.set('from', format(addDays(productDate(today), 1 - Number(state.period)), 'yyyy-MM-dd'));
  if (state.period !== 'all') params.set('to', today);
  if (state.type) params.set('type', state.type);
  if (state.query) params.set('q', state.query);
  return params;
}

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** “Hoje” or “Sábado, 6 de dezembro de 2026”. */
export function historyDayHeading(day: string, today: string) {
  if (day === today) return 'Hoje';
  const date = productDate(day);
  return `${capitalize(WEEKDAYS[date.getDay()])}, ${date.getDate()} de ${MONTHS[date.getMonth()]} de ${date.getFullYear()}`;
}

/** The loaded records by day, newest day first, keeping the API order inside each day. */
export function historyDays(rows: HistoryRecord[]) {
  const days = new Map<string, HistoryRecord[]>();
  for (const row of rows) {
    const day = days.get(row.record.occurredOn);
    if (day) day.push(row);
    else days.set(row.record.occurredOn, [row]);
  }
  return [...days].map(([day, records]) => ({ day, records }));
}

/** What the record says in the diary; a movie watched again names the cycle (“Assistido pela 2ª vez”). */
export function historyText({ record, item, cycleNumber }: HistoryRecord) {
  if (record.type === 'WATCH' && cycleNumber > 1) return `Assistido pela ${cycleNumber}ª vez`;
  return recordText(record, item.type);
}

/** Episodes, sessions and the movie watch feed the progress; the state and rating records are the cycle's own trail. */
export const isCorrectable = (row: HistoryRecord) => row.record.type !== 'STATUS' && row.record.type !== 'RATING';
