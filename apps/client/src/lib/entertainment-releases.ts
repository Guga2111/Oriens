import { addMonths, differenceInCalendarDays, format, getDaysInMonth, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { ReleaseEvent, ReleaseInfo, ReleaseSource } from '@/types/entertainment';
import { MEDIA_TYPES, isEpisodic } from './entertainment';

export type ReleaseFormat = 'calendar' | 'agenda';

export function releaseState(params: URLSearchParams, today: string) {
  const source: ReleaseSource = params.get('origem') === 'minha-lista' ? 'MY_LIST' : 'POPULAR';
  const view: ReleaseFormat = params.get('formato') === 'agenda' ? 'agenda' : 'calendar';
  const rawMonth = params.get('mes');
  const month = rawMonth && validReleaseMonth(rawMonth) ? rawMonth : today.slice(0, 7);
  const type = MEDIA_TYPES.find(type => type === params.get('tipo')) ?? null;
  return { source, view, month, type: source === 'POPULAR' && type === 'BOOK' ? null : type };
}

export function validReleaseMonth(month: string) {
  return /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

export function adjacentMonth(month: string, offset: number) {
  const date = addMonths(parseISO(`${month}-01`), offset);
  return date.getFullYear() >= 1 && date.getFullYear() <= 9999 ? format(date, 'yyyy-MM') : null;
}

export function releaseMonthTitle(month: string) {
  const label = format(parseISO(`${month}-01`), "MMMM 'de' yyyy", { locale: ptBR });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function releaseWeeks(month: string) {
  const first = parseISO(`${month}-01`);
  const offset = (first.getDay() + 6) % 7;
  const count = getDaysInMonth(first);
  const dates = Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, index) => {
    const day = index - offset + 1;
    return day >= 1 && day <= count ? `${month}-${String(day).padStart(2, '0')}` : null;
  });
  return Array.from({ length: dates.length / 7 }, (_, week) => dates.slice(week * 7, week * 7 + 7));
}

export function releasesByDay(events: ReleaseEvent[]) {
  const dates = new Map<string, ReleaseEvent[]>();
  for (const event of events) {
    const day = event.release.date;
    if (!dates.has(day)) dates.set(day, []);
    dates.get(day)?.push(event);
  }
  return dates;
}

export function releaseKey({ release, entry }: ReleaseEvent) {
  const { ref, date, episode, season } = release;
  return JSON.stringify([ref?.provider, ref?.externalId ?? entry?.id, date, season, episode]);
}

export function releaseDescription(release: ReleaseInfo) {
  if (release.episode != null) return `Episódio ${release.episode}`;
  if (isEpisodic(release.type)) return 'Estreia da temporada';
  if (release.type === 'BOOK') return 'Lançamento da edição';
  return 'Lançamento';
}

export function relativeReleaseDay(date: string, today: string) {
  const days = differenceInCalendarDays(parseISO(date), parseISO(today));
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Amanhã';
  if (days === -1) return 'Ontem';
  return days > 0 ? `Em ${days} dias` : `Há ${-days} dias`;
}

export function releaseDateLabel(date: string) {
  return format(parseISO(date), "d 'de' MMMM", { locale: ptBR });
}

export function releaseWeekday(date: string) {
  return format(parseISO(date), 'EEE', { locale: ptBR }).slice(0, 3);
}
