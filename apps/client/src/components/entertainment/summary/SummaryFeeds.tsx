import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowUpDown, BookOpen, Calendar, Film, Gamepad2, Star, Tv, type LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { MEDIA_TYPE_LABEL, entryPath, shortDate } from '@/lib/entertainment';
import {
  activityEvents, countdownLabel, dayHeading, upcomingGroup, upcomingText,
} from '@/lib/entertainment-summary';
import { cn } from '@/lib/utils';
import type { ConsumptionRecord, LibraryItem, SummaryActivity, SummaryUpcoming } from '@/types/entertainment';
import { MediaCover } from '../MediaCover';
import { MEDIA_TYPE_ICON } from '../mediaTypeIcons';

const UPCOMING_SHOWN = 4;
const ACTIVITY_SHOWN = 4;

const KIND_ICON: Record<ConsumptionRecord['type'], LucideIcon> = {
  EPISODE: Tv, GAME_SESSION: Gamepad2, READING_SESSION: BookOpen, WATCH: Film, STATUS: ArrowUpDown, RATING: Star,
};

const row = 'relative -mx-2 flex min-h-[3.25rem] items-center gap-3 rounded-md px-2 py-1.5 transition-colors duration-[120ms] ease-out hover:bg-muted/50';
const titleLink = 'truncate text-sm font-medium after:absolute after:inset-0 after:z-[1] after:rounded-md focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring';

function FeedGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="[&+&]:mt-3">
      <p className="mb-1 text-xs font-medium text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function ItemLink({ entryId, item }: { entryId: number; item: LibraryItem }) {
  return <Link to={entryPath({ id: entryId })} className={titleLink}>{item.title}</Link>;
}

/** Próximos lançamentos da sua lista: a countdown, grouped by nearness, the soonest one larger. */
export function UpcomingList({ upcoming, today }: { upcoming: SummaryUpcoming[]; today: string }) {
  const shown = upcoming.slice(0, UPCOMING_SHOWN);
  if (!shown.length) return <p className="py-6 text-center text-sm text-muted-foreground">Nada com data marcada na sua lista por enquanto.</p>;
  const groups = [...new Set(shown.map(u => upcomingGroup(u.date, today)))];
  return (
    <>
      {groups.map(group => (
        <FeedGroup key={group} label={group}>
          <ul className="flex flex-col">
            {shown.filter(u => upcomingGroup(u.date, today) === group).map(u => {
              const TypeIcon = MEDIA_TYPE_ICON[u.item.type];
              const soon = upcomingGroup(u.date, today) === 'Esta semana';
              return (
                <li key={`${u.entryId}-${u.date}`} className={row}>
                  <MediaCover item={u.item} thumbnail className={u === shown[0] ? 'w-11' : 'w-7'} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <ItemLink entryId={u.entryId} item={u.item} />
                    <span className="flex gap-1.5 overflow-hidden">
                      <Badge variant="chip"><TypeIcon aria-hidden />{MEDIA_TYPE_LABEL[u.item.type].label}</Badge>
                      <Badge variant="chip">{u.item.type === 'BOOK' ? <BookOpen aria-hidden /> : <Calendar aria-hidden />}{upcomingText(u)}</Badge>
                    </span>
                  </div>
                  <div className="flex flex-col items-end gap-1 whitespace-nowrap text-right text-xs">
                    <span className={cn('text-[0.8125rem] font-medium', soon && 'text-primary')}>{countdownLabel(u.date, today)}</span>
                    <span className="text-muted-foreground">{shortDate(u.date)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </FeedGroup>
      ))}
    </>
  );
}

/** Atividade recente: day headings, a rail between the events, the action's icon on the cover and episodes folded. */
export function ActivityList({ activity, today }: { activity: SummaryActivity[]; today: string }) {
  const events = activityEvents(activity, ACTIVITY_SHOWN);
  if (!events.length) return <p className="py-6 text-center text-sm text-muted-foreground">Nenhum registro ainda.</p>;
  const days = [...new Set(events.map(e => e.day))];
  return (
    <>
      {days.map(day => (
        <FeedGroup key={day} label={dayHeading(day, today)}>
          <ul className="flex flex-col">
            {events.filter(e => e.day === day).map(event => {
              const KindIcon = KIND_ICON[event.kind];
              return (
                <li key={event.key} className={cn(row,
                  'before:absolute before:inset-y-0 before:left-[calc(0.5rem+0.875rem-0.5px)] before:w-px before:bg-border',
                  'first:before:top-1/2 last:before:bottom-1/2 only:before:hidden')}>
                  <div className="relative z-[1] shrink-0">
                    <MediaCover item={event.item} thumbnail className="w-7" />
                    <span aria-hidden className="absolute -bottom-[0.3125rem] -right-[0.4375rem] grid size-[1.125rem] place-items-center rounded-full border bg-card text-foreground">
                      <KindIcon className="size-2.5" />
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <ItemLink entryId={event.entryId} item={event.item} />
                    <span className="truncate text-xs text-muted-foreground">
                      {event.text}{event.count > 1 && <> <span className="text-xs">· {event.count} registros</span></>}
                    </span>
                  </div>
                  <span className="text-xs tabular-nums text-muted-foreground">{event.time}</span>
                </li>
              );
            })}
          </ul>
        </FeedGroup>
      ))}
    </>
  );
}
