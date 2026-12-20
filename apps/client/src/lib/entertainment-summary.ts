import { differenceInCalendarDays } from 'date-fns';
import { productDate } from '@/lib/product-time';
import type {
  ConsumptionRecord, ContinueItem, LibrarySummary, MediaType, SummaryActivity, SummaryIndicators, SummaryPeriod, SummaryUpcoming,
} from '@/types/entertainment';
import { MEDIA_TYPE_LABEL, entryProgress, formatMinutes, shortDate, statusLabel } from './entertainment';

export const SUMMARY_PERIODS: readonly { value: SummaryPeriod; label: string }[] = [
  { value: 'MONTH', label: 'Mês' }, { value: 'YEAR', label: 'Ano' }, { value: 'ALL', label: 'Tudo' },
];

/** The period in the URL (`?periodo=ano`); the month when absent or unknown. */
export function summaryPeriodFromParams(params: URLSearchParams): SummaryPeriod {
  return ({ ano: 'YEAR', tudo: 'ALL' } as const)[params.get('periodo') as 'ano' | 'tudo'] ?? 'MONTH';
}

export function summaryPeriodToParams(period: SummaryPeriod) {
  return new URLSearchParams(period === 'MONTH' ? {} : { periodo: period === 'YEAR' ? 'ano' : 'tudo' });
}

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const parts = (iso: string) => iso.slice(0, 10).split('-').map(Number) as [number, number, number];
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** “dezembro de 2026”, “2026” or “todo o histórico”. */
export function periodLabel(summary: Pick<LibrarySummary, 'period' | 'to'>) {
  const [year, month] = parts(summary.to);
  if (summary.period === 'MONTH') return `${MONTHS[month - 1]} de ${year}`;
  return summary.period === 'YEAR' ? String(year) : 'todo o histórico';
}

/** “em dezembro de 2026”, “em 2026” or “no histórico”: the period inside an empty state or a chart label. */
export const inPeriod = (summary: Pick<LibrarySummary, 'period' | 'to'>) =>
  (summary.period === 'ALL' ? 'no histórico' : `em ${periodLabel(summary)}`);

/** The previous window as the comparison names it: “1 a 7 de novembro” or “2025 até 8 dez”. */
export function previousLabel(previous: { from: string; to: string }, period: SummaryPeriod) {
  const [year, month, day] = parts(previous.to);
  if (period === 'MONTH') return day === 1 ? `1º de ${MONTHS[month - 1]}` : `1 a ${day} de ${MONTHS[month - 1]}`;
  return month === 12 && day === 31 ? String(year) : `${year} até ${day} ${MON[month - 1]}`;
}

/** A timeline point on the axis (“1/12”, “jan”, “2026”) and in the tooltip (“1 de dezembro”, “Janeiro de 2026”). */
export function pointLabels(period: SummaryPeriod, start: string) {
  const [year, month, day] = parts(start);
  if (period === 'MONTH') return { short: `${day}/${month}`, full: `${day} de ${MONTHS[month - 1]}` };
  if (period === 'YEAR') return { short: MON[month - 1], full: capitalize(`${MONTHS[month - 1]} de ${year}`) };
  return { short: String(year), full: String(year) };
}

/* ---------- Indicators ---------- */

export type KpiKind = 'count' | 'time' | 'decimal' | 'percent';

/** 454 min → “7 h 34 min”, 9 → “9,0”, 67 → “67%”; null → “—”. */
export function formatKpi(kind: KpiKind, value: number | null) {
  if (value == null) return '—';
  if (kind === 'time') return formatMinutes(value);
  if (kind === 'decimal') return value.toFixed(1).replace('.', ',');
  if (kind === 'percent') return `${value}%`;
  return value.toLocaleString('pt-BR');
}

/** The change against the previous window: “+1”, “−1 h 45 min”, “+0,5”, “+17 p.p.”; ten hours or more in whole hours. */
export function formatDelta(kind: KpiKind, delta: number) {
  const sign = delta > 0 ? '+' : '−';
  const size = Math.abs(delta);
  if (kind === 'time') return `${sign}${size >= 600 ? `${Math.round(size / 60)} h` : formatMinutes(size)}`;
  if (kind === 'decimal') return `${sign}${size.toFixed(1).replace('.', ',')}`;
  if (kind === 'percent') return `${sign}${size} p.p.`;
  return `${sign}${size.toLocaleString('pt-BR')}`;
}

export type FlowKey = 'completed' | 'watchedMinutes' | 'playedMinutes' | 'pagesRead' | 'episodes';
export type KpiKey = FlowKey | 'inProgress' | 'backlog' | 'averageRating' | 'completionRate';

export function kpiValue(summary: LibrarySummary, key: KpiKey): number | null {
  return key === 'inProgress' || key === 'backlog' ? summary[key] : summary.indicators[key];
}

/** Completed cycles of a closed window over all closed cycles: “2 de 3 ciclos encerrados”. */
export function closedCyclesText(indicators: SummaryIndicators) {
  const closed = indicators.completed + indicators.dropped;
  return closed === 0 ? 'Nenhum ciclo encerrado' : `${indicators.completed} de ${closed} ${closed === 1 ? 'ciclo encerrado' : 'ciclos encerrados'}`;
}

/* ---------- Dates relative to the product's today ---------- */

const daysFrom = (today: string, iso: string) => differenceInCalendarDays(productDate(iso.slice(0, 10)), productDate(today));

/** An instant as its product date (America/Recife). */
export const productDay = (instant: string) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Recife', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date(instant));

/** “hoje”, “ontem”, “há 5 dias” or, from 30 days on, “7 dez”. */
export function agoLabel(day: string, today: string) {
  const days = -daysFrom(today, day);
  if (days <= 0) return 'hoje';
  if (days === 1) return 'ontem';
  return days < 30 ? `há ${days} dias` : shortDate(day);
}

/** “hoje”, “amanhã”, “em 5 dias” or “em 2 meses”. */
export function countdownLabel(day: string, today: string) {
  const days = daysFrom(today, day);
  if (days <= 0) return 'hoje';
  if (days === 1) return 'amanhã';
  return days < 45 ? `em ${days} dias` : `em ${Math.round(days / 30)} meses`;
}

/** “Hoje”, “Ontem” or “Sábado, 5 dez”. */
export function dayHeading(day: string, today: string) {
  const days = daysFrom(today, day);
  if (days === 0) return 'Hoje';
  if (days === -1) return 'Ontem';
  const date = productDate(day.slice(0, 10));
  return `${capitalize(WEEKDAYS[date.getDay()])}, ${date.getDate()} ${MON[date.getMonth()]}`;
}

/** The time of an instant in the product's clock: “22:41”. */
export const productTime = (instant: string) => new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Recife', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
}).format(new Date(instant));

/* ---------- Continue de onde parou ---------- */

export interface ContinueView {
  /** What comes next, in one line. */
  next: string;
  /** The progress in words, under it. */
  caption: string;
  /** Percentage for the bar on the thumbnail and beside the caption; null for games and movies. */
  percent: number | null;
  /** The release the card waits for, shown in place of the action: “Ep. 9 em 12 dez” or “Em produção”. */
  waiting: string | null;
}

const episodeWord = (season: number, episode: number) => (season > 1 ? `T${season}, ep. ${episode}` : `ep. ${episode}`);

export function continueView({ entry, upcomingEpisode, upcomingOn, lastSession }: ContinueItem): ContinueView {
  const progress = entryProgress(entry);
  const p = entry.progress;
  switch (entry.item.type) {
    case 'SERIES': case 'ANIME': {
      const seen = p.watchedEpisodes ?? 0;
      const caption = `${seen} de ${p.totalEpisodes ?? 0} episódios`;
      if (entry.awaitingRelease) {
        const dated = upcomingEpisode && upcomingOn;
        return {
          next: dated ? `Em dia, ${episodeWord(upcomingEpisode.season, upcomingEpisode.episode)} em ${shortDate(upcomingOn)}` : 'Em dia, aguardando a temporada',
          caption, percent: progress.percent,
          waiting: dated ? `Ep. ${upcomingEpisode.episode} em ${shortDate(upcomingOn)}` : 'Em produção',
        };
      }
      const next = entry.nextEpisode;
      return { next: next ? `Próximo: ${episodeWord(next.season, next.episode)}` : caption, caption, percent: progress.percent, waiting: null };
    }
    case 'GAME':
      return {
        next: lastSession
          ? `Última sessão: ${formatMinutes(lastSession.minutes)}${lastSession.platform ? ` no ${lastSession.platform}` : ''}`
          : 'Nenhuma sessão ainda',
        caption: `${formatMinutes(p.minutesPlayed ?? 0)} jogadas`, percent: null, waiting: null,
      };
    case 'BOOK': {
      const page = p.currentPage ?? 0;
      if (!p.totalPages) return { next: `Página ${page}`, caption: 'Total de páginas não informado', percent: null, waiting: null };
      return { next: `Faltam ${Math.max(0, p.totalPages - page)} páginas`, caption: `Página ${page} de ${p.totalPages}`, percent: p.percent ?? 0, waiting: null };
    }
    default:
      return {
        next: 'Ainda não assistido', caption: entry.item.runtimeMinutes ? `${formatMinutes(entry.item.runtimeMinutes)} de duração` : '',
        percent: null, waiting: null,
      };
  }
}

/* ---------- Próximos lançamentos ---------- */

const PREMIERE: Record<MediaType, string> = {
  MOVIE: 'Estreia', SERIES: 'Estreia', ANIME: 'Estreia', GAME: 'Lançamento', BOOK: 'Lançamento da edição',
};

export function upcomingText(upcoming: SummaryUpcoming) {
  const e = upcoming.episode;
  if (!e) return PREMIERE[upcoming.item.type];
  return e.season > 1 ? `Temporada ${e.season}, episódio ${e.episode}` : `Episódio ${e.episode}`;
}

/** Esta semana (up to 7 days), Este mês or Depois. */
export function upcomingGroup(day: string, today: string) {
  if (daysFrom(today, day) <= 7) return 'Esta semana';
  return day.slice(0, 7) === today.slice(0, 7) ? 'Este mês' : 'Depois';
}

/* ---------- Atividade recente ---------- */

export interface ActivityEvent {
  key: number;
  entryId: number;
  item: SummaryActivity['item'];
  kind: ConsumptionRecord['type'];
  day: string;
  time: string;
  text: string;
  /** Records folded in this line: episodes of one item on one day. */
  count: number;
}

export function recordText(record: ConsumptionRecord, type: MediaType) {
  switch (record.type) {
    case 'EPISODE':
      if (record.season === 0) return `Especial ${record.episode}`;
      return record.season > 1 ? `Temporada ${record.season}, episódio ${record.episode}` : `Episódio ${record.episode}`;
    case 'GAME_SESSION':
      return `Sessão de ${formatMinutes(record.minutes)}${record.platform ? ` no ${record.platform}` : ''}`;
    case 'READING_SESSION':
      return `Páginas ${record.startPage} a ${record.endPage}`;
    case 'WATCH':
      return 'Assistido';
    case 'STATUS':
      return record.fromStatus
        ? `De ${statusLabel(record.fromStatus, type)} para ${statusLabel(record.toStatus, type)}`
        : `Marcado como ${statusLabel(record.toStatus, type)}`;
    default:
      return record.rating == null ? 'Nota removida' : `Nota ${record.rating}`;
  }
}

const joinWords = (words: (string | number)[]) =>
  words.length < 2 ? String(words[0] ?? '') : `${words.slice(0, -1).join(', ')} e ${words[words.length - 1]}`;

/**
 * The latest records as lines: episodes of the same item on the same day, one after the other, fold into one line
 * (“Episódios 4 e 5”). At most `limit` lines.
 */
export function activityEvents(activity: SummaryActivity[], limit: number): ActivityEvent[] {
  const events: (ActivityEvent & { episodes: ConsumptionRecord[] })[] = [];
  for (const { entryId, item, record } of activity) {
    const last = events[events.length - 1];
    if (last && record.type === 'EPISODE' && last.kind === 'EPISODE' && last.entryId === entryId && last.day === record.occurredOn
      && record.season === last.episodes[0].season) {
      last.episodes.push(record);
      continue;
    }
    if (events.length === limit) break;
    events.push({
      key: record.id, entryId, item, kind: record.type, day: record.occurredOn, time: productTime(record.createdAt),
      text: recordText(record, item.type), count: 1, episodes: [record],
    });
  }
  return events.map(({ episodes, ...event }) => episodes.length < 2 ? event : {
    ...event,
    count: episodes.length,
    text: `${episodes[0].season > 1 ? `Temporada ${episodes[0].season}, episódios` : 'Episódios'} ${joinWords(episodes.map(e => e.episode).sort((a, b) => a - b))}`,
  });
}

/* ---------- Gráficos ---------- */

/** One color per type, the same in every chart. */
export const TYPE_COLOR: Record<MediaType, string> = {
  MOVIE: 'hsl(var(--chart-1))', SERIES: 'hsl(var(--chart-2))', ANIME: 'hsl(var(--chart-3))',
  GAME: 'hsl(var(--chart-4))', BOOK: 'hsl(var(--chart-5))',
};

export const typePlural = (type: MediaType) => MEDIA_TYPE_LABEL[type].plural;
