import { Fragment } from 'react';
import { Link } from 'react-router';
import { entryPath, MEDIA_TYPE_LABEL, shortDate } from '@/lib/entertainment';
import { relativeReleaseDay, releaseDateLabel, releaseDescription, releaseKey, releaseWeekday } from '@/lib/entertainment-releases';
import { cn } from '@/lib/utils';
import type { ReleaseEvent, ReleaseSource } from '@/types/entertainment';
import { MediaCover } from '../MediaCover';
import { MEDIA_TYPE_ICON } from '../mediaTypeIcons';
import { ReleaseActions } from './ReleaseActions';

function AgendaRow({ event }: { event: ReleaseEvent }) {
  const { release, entry } = event;
  const Icon = MEDIA_TYPE_ICON[release.type];
  return (
    <li className="relative flex min-h-[3.75rem] min-w-0 items-center gap-3 border-b px-3 py-2 transition-colors duration-[120ms] last:border-b-0 hover:bg-accent/60 focus-within:bg-accent/40">
      <MediaCover item={release} thumbnail className="w-8 rounded-sm" />
      <div className="min-w-0 flex-1">
        {entry ? (
          <Link to={entryPath(entry)}
            className="block truncate text-sm font-medium after:absolute after:inset-0 after:z-[1] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">
            {release.title}
          </Link>
        ) : <p className="truncate text-sm font-medium">{release.title}</p>}
        <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <Icon aria-hidden className="size-3.5 shrink-0" />
          <span>{MEDIA_TYPE_LABEL[release.type].label}</span><span aria-hidden>·</span>
          <span className="truncate">{releaseDescription(release)}</span>
        </p>
      </div>
      <div className="relative z-10 flex max-w-[50%] shrink-0 items-center gap-1">
        <ReleaseActions event={event} />
      </div>
    </li>
  );
}

export function ReleaseAgenda({ days, today, month, source }: {
  days: ReadonlyMap<string, ReleaseEvent[]>; today: string; month: string; source: ReleaseSource;
}) {
  const groups = [...days];
  const events = groups.flatMap(([, entries]) => entries);
  const count = events.length;
  const next = month === today.slice(0, 7) ? groups.find(([date]) => date >= today)?.[0] : null;
  return (
    <>
      <p className="mb-4 text-[0.8125rem] text-muted-foreground">
        <span className="tabular-nums">{count}</span> {count === 1 ? 'lançamento' : 'lançamentos'} no mês
        {source === 'POPULAR' && <>, <span className="tabular-nums">{events.filter(event => event.entry).length}</span> na sua lista</>}
      </p>
      <div className="flex max-w-[52rem] flex-col gap-3">
        {groups.map(([date, releases]) => (
          <Fragment key={date}>
            {date === next && date !== today && (
              <div role="separator" aria-label={`Hoje, ${shortDate(today)}`}
                className="flex items-center gap-2 pl-1 text-xs font-medium leading-[18px] text-primary before:size-2 before:rounded-full before:bg-primary after:h-px after:flex-1 after:bg-primary/50 md:pl-[6.25rem]">
                Hoje, {shortDate(today)}
              </div>
            )}
            <section aria-labelledby={`release-day-${date}`} className="grid items-start gap-1.5 md:grid-cols-[5.5rem_minmax(0,1fr)] md:gap-4">
              <h3 id={`release-day-${date}`} className="md:sticky md:top-0 md:pt-2">
                <time dateTime={date} aria-label={releaseDateLabel(date)} aria-current={date === today ? 'date' : undefined}
                  className="flex items-baseline gap-x-1.5 md:grid md:grid-cols-[auto_1fr]">
                  <span className={cn('text-base font-semibold leading-6 tracking-tight tabular-nums md:text-2xl md:leading-7',
                    date === today && 'text-primary', date < today && 'text-muted-foreground')}>{Number(date.slice(-2))}</span>
                  <span className="text-[0.8125rem] text-muted-foreground">{releaseWeekday(date)}</span>
                  <span className={cn('col-span-full ml-auto text-xs text-muted-foreground md:ml-0', date === today && 'font-medium text-primary')}>
                    {relativeReleaseDay(date, today)}
                  </span>
                </time>
              </h3>
              <ul aria-label={`${releases.length} ${releases.length === 1 ? 'lançamento' : 'lançamentos'} em ${releaseDateLabel(date)}`}
                className={cn('overflow-hidden rounded-lg border bg-card', date < today && '[&_li>div:not(:last-child)]:opacity-70')}>
                {releases.map(event => <AgendaRow key={releaseKey(event)} event={event} />)}
              </ul>
            </section>
          </Fragment>
        ))}
      </div>
    </>
  );
}
