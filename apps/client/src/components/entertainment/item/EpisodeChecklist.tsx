import { useState } from 'react';
import { Check, Hourglass, ListChecks } from 'lucide-react';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useLibraryActions, usePendingEntryIds } from '@/hooks/useEntertainment';
import { entryProgress, formatMinutes, shortDate } from '@/lib/entertainment';
import { initialSeason, remainingMinutes, upTo, wholeSeason, type ChecklistEpisode, type ChecklistSeason } from '@/lib/entertainment-item';
import { cn } from '@/lib/utils';
import type { LibraryEntry } from '@/types/entertainment';

const seasonName = (season: ChecklistSeason) => (season.number === 0 ? 'Especiais' : `Temporada ${season.number}`);
const pad = (n: number) => String(n).padStart(2, '0');

function when(e: ChecklistEpisode) {
  if (!e.released) return e.airDate ? `Lança em ${shortDate(e.airDate)}` : 'Sem data';
  if (!e.airDate) return e.runtimeMinutes ? `${e.runtimeMinutes} min` : '';
  return e.runtimeMinutes ? `${shortDate(e.airDate)}, ${e.runtimeMinutes} min` : shortDate(e.airDate);
}

/** Overall progress: the bar, watched of total and released, the time left and, while airing, the next date. */
function ProgressHead({ entry, seasons, averageRuntime }: { entry: LibraryEntry; seasons: ChecklistSeason[]; averageRuntime: number | null }) {
  const progress = entryProgress(entry);
  const p = entry.progress;
  const remaining = remainingMinutes(seasons, averageRuntime);
  const upcoming = seasons.filter(season => season.number > 0).flatMap(season => season.episodes)
    .find(e => !e.released && e.airDate);
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
      <Progress value={progress.percent ?? 0} aria-label={progress.label} className="h-1.5 min-w-40 flex-1 bg-muted" />
      <span className="tabular-nums">
        {p.watchedEpisodes ?? 0}/{p.totalEpisodes ?? 0} episódios, {p.releasedEpisodes ?? 0} lançados
        {remaining != null && remaining > 0 && <span className="text-muted-foreground">, faltam {formatMinutes(remaining)}</span>}
      </span>
      {entry.awaitingRelease && (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs">
          <Hourglass aria-hidden className="size-3.5 text-now" />
          Aguardando lançamento{upcoming?.airDate ? `, ep. ${upcoming.number} em ${shortDate(upcoming.airDate)}` : ''}
        </span>
      )}
    </div>
  );
}

/**
 * Episodes of a series or anime: overall progress, the season picker, Marcar próximo, Temporada inteira and the
 * checklist, where the whole row marks or unmarks a released episode and “Até aqui” marks up to it. An episode not
 * released yet stays focusable and says why it cannot be marked.
 */
export function EpisodeChecklist({ entry, seasons, averageRuntime }: {
  entry: LibraryEntry; seasons: ChecklistSeason[]; averageRuntime: number | null;
}) {
  const actions = useLibraryActions();
  const busy = usePendingEntryIds().includes(entry.id);
  const [picked, setPicked] = useState<number | null>(null);
  const next = entry.nextEpisode;
  const current = seasons.find(season => season.number === (picked ?? initialSeason(seasons, next))) ?? seasons[0];
  const open = current ? wholeSeason(current) : [];
  const writable = !busy;
  const showNext = next != null && !entry.awaitingRelease;

  const toggle = (e: ChecklistEpisode) => {
    if (!e.released || !writable) return;
    if (e.watched) void actions.unmarkEpisode(entry, { season: e.season, episode: e.number });
    else void actions.markEpisodes(entry, [{ season: e.season, episode: e.number }]);
  };

  return (
    <>
      <ProgressHead entry={entry} seasons={seasons} averageRuntime={averageRuntime} />

      {current && <>
        {(seasons.length > 1 || showNext || open.length > 0) && <div className="mb-3 flex flex-wrap items-center gap-2">
          {seasons.length > 1 && <>
            <SegmentedControl label="Temporada" value={String(current.number)} onChange={value => setPicked(Number(value))}
              options={seasons.map(season => ({ value: String(season.number), label: seasonName(season) }))} />
            <span className="text-xs tabular-nums text-muted-foreground" aria-label={`${seasonName(current)}: ${current.watched} de ${current.total} assistidos`}>
              {current.watched}/{current.total}
            </span>
          </>}
          <span className="flex-1" />
          {showNext && next && (
            <Button type="button" size="sm" disabled={!writable} onClick={() => void actions.markNextEpisode(entry)}>
              <Check aria-hidden />Marcar ep. {next.episode}
            </Button>
          )}
          {open.length > 0 && (
            <Button type="button" variant="outline" size="sm" disabled={!writable} onClick={() => void actions.markEpisodes(entry, open)}>
              <ListChecks aria-hidden />Temporada inteira
            </Button>
          )}
        </div>}
        {current.number === 0 && <p className="mb-3 text-xs text-muted-foreground">Os especiais aparecem aqui, mas não contam no progresso geral.</p>}
        <ul aria-label={`Episódios de ${seasonName(current)}`} aria-busy={busy} className="rounded-lg border bg-card">
          {current.episodes.map(e => {
            const isNext = next?.season === e.season && next.episode === e.number;
            const name = e.title ?? `Episódio ${e.number}`;
            const reason = e.airDate ? `Lança em ${shortDate(e.airDate)}` : 'Ainda sem data de lançamento';
            const box = (
              <Checkbox checked={e.watched} aria-disabled={!e.released || undefined} disabled={e.released && !writable}
                aria-label={`Episódio ${e.number}${e.title ? `, ${e.title}` : ''}${e.released ? '' : `, ainda não lançado. ${reason}`}`}
                onCheckedChange={() => toggle(e)}
                onClick={event => { if (!e.released) event.preventDefault(); }}
                // The box's hit area covers the row, so a click anywhere on it toggles the episode.
                className={cn('static z-[1] after:inset-0 after:z-[1]', e.released ? 'after:cursor-pointer' : 'cursor-not-allowed opacity-50 hover:bg-transparent after:cursor-default')} />
            );
            return (
              <li key={e.number} className={cn(
                'group/ep relative grid min-h-11 grid-cols-[auto_2rem_minmax(0,1fr)_auto_4.5rem] items-center gap-3 border-b px-3 py-1 transition-colors duration-[120ms] first:rounded-t-lg last:rounded-b-lg last:border-b-0 has-[button[role=checkbox]:focus-visible]:bg-muted/50 max-md:grid-cols-[auto_1.75rem_minmax(0,1fr)_auto]',
                e.released && 'hover:bg-muted/50', isNext && 'bg-muted/50')}>
                {e.released ? box : (
                  <Tooltip>
                    <TooltipTrigger asChild>{box}</TooltipTrigger>
                    <TooltipContent>{reason}</TooltipContent>
                  </Tooltip>
                )}
                <span className="text-xs tabular-nums text-muted-foreground">{pad(e.number)}</span>
                <span className={cn('min-w-0 truncate text-sm', (e.watched || !e.released) && 'text-muted-foreground')}>{name}</span>
                <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground max-md:hidden">{when(e)}</span>
                <span className="relative z-10 flex justify-end">
                  {e.released && !e.watched && (
                    <Button type="button" variant="ghost" size="sm" disabled={!writable} aria-label={`Marcar até o episódio ${e.number}`}
                      onClick={() => void actions.markEpisodes(entry, upTo(current, e.number))}
                      className="[@media(hover:hover)]:md:opacity-0 [@media(hover:hover)]:md:transition-opacity [@media(hover:hover)]:md:group-hover/ep:opacity-100 focus-visible:opacity-100">
                      Até aqui
                    </Button>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </>}
    </>
  );
}
