import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { entryPath, MEDIA_TYPE_LABEL } from '@/lib/entertainment';
import { releaseDateLabel, releaseDescription, releaseKey, releaseWeeks } from '@/lib/entertainment-releases';
import { cn } from '@/lib/utils';
import type { ReleaseEvent } from '@/types/entertainment';
import { MediaCover } from '../MediaCover';
import { ReleaseActions } from './ReleaseActions';

const WEEKDAYS = [
  ['seg', 'Segunda-feira'], ['ter', 'Terça-feira'], ['qua', 'Quarta-feira'], ['qui', 'Quinta-feira'],
  ['sex', 'Sexta-feira'], ['sáb', 'Sábado'], ['dom', 'Domingo'],
];

function CalendarEvent({ event }: { event: ReleaseEvent }) {
  const { release, entry } = event;
  const description = releaseDescription(release);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm"
          aria-label={`${release.title}, ${description}, ${releaseDateLabel(release.date)}`}
          className={cn('h-auto w-full min-w-0 justify-start gap-1.5 border-border bg-card p-0 text-left font-normal max-md:min-h-0 max-md:min-w-0 max-md:border-0 md:h-6 md:rounded-md md:px-1',
            entry && 'md:border-primary/50')}>
          <MediaCover item={release} thumbnail className="w-full max-w-6 rounded-[2px] md:w-3" />
          <span className="hidden truncate md:inline">{release.title}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64" aria-label={release.title}>
        <div className="flex gap-3">
          <MediaCover item={release} thumbnail className="w-10" />
          <div className="min-w-0">
            <p className="text-sm font-medium [overflow-wrap:anywhere]">{release.title}</p>
            <p className="text-xs text-muted-foreground">{MEDIA_TYPE_LABEL[release.type].label} · {description}</p>
            <time className="text-xs text-muted-foreground" dateTime={release.date}>{releaseDateLabel(release.date)}</time>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-1">
          <ReleaseActions event={event} />
        </div>
        {entry && <Button asChild variant="ghost" size="sm" className="mt-1">
          <Link to={entryPath(entry)}>Ver item<ChevronRight aria-hidden /></Link>
        </Button>}
      </PopoverContent>
    </Popover>
  );
}

export function ReleaseMonthGrid({ month, today, days }: { month: string; today: string; days: ReadonlyMap<string, ReleaseEvent[]> }) {
  return (
    <div className="rounded-lg border bg-card">
      <Table aria-label="Calendário de lançamentos" className="min-w-0 table-fixed">
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            {WEEKDAYS.map(([short, full]) => (
              <TableHead key={short} scope="col" aria-label={full}
                className="h-11 border-r px-2 text-xs last:border-r-0">{short}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {releaseWeeks(month).map((week, index, weeks) => (
            <TableRow key={index} className="hover:bg-transparent">
              {week.map((date, column) => (
                <TableCell key={column} aria-label={date ? releaseDateLabel(date) : undefined}
                  className={cn('border-r p-0 align-top last:border-r-0', !date && 'bg-muted/40')}>
                  <div className={cn('flex flex-col gap-1 p-1 md:p-1.5', index + 1 === weeks.length
                    ? 'min-h-[3.25rem] md:min-h-[6.5rem]' : 'min-h-[calc(3.25rem-1px)] md:min-h-[calc(6.5rem-1px)]')}>
                    {date && (
                      <time dateTime={date} aria-current={date === today ? 'date' : undefined}
                        className={cn('grid size-[1.375rem] place-items-center text-xs tabular-nums',
                          date === today && 'rounded-full bg-primary font-semibold text-primary-foreground')}>
                        {Number(date.slice(-2))}
                      </time>
                    )}
                    {date && days.get(date)?.map(event => <CalendarEvent key={releaseKey(event)} event={event} />)}
                  </div>
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
