import { Link } from 'react-router';
import { Star } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { MEDIA_TYPE_LABEL, entryPath, entryProgress, isEpisodic } from '@/lib/entertainment';
import type { LibraryEntry } from '@/types/entertainment';
import { EntryMarks } from './EntryMarks';
import { EntryStatus } from './EntryStatus';
import { MediaCover } from './MediaCover';
import { MEDIA_TYPE_ICON } from './mediaTypeIcons';

/** The number that matters next to the state while in progress: episodes, percentage or hours played. */
function sideFigure(entry: LibraryEntry) {
  if (entry.status !== 'IN_PROGRESS') return null;
  const progress = entryProgress(entry);
  if (isEpisodic(entry.item.type)) return progress.text;
  if (entry.item.type === 'BOOK') return progress.percent != null ? `${progress.percent}%` : null;
  if (entry.item.type === 'GAME') return entry.progress?.minutesPlayed ? progress.text : null;
  return null;
}

/**
 * Poster card: the cover is the card, with a thin progress bar at its base and the personal rating at its top left;
 * below, the title in up to two lines, type and year, and the state with the figure that matters.
 */
function PosterCard({ entry }: { entry: LibraryEntry }) {
  const progress = entryProgress(entry);
  const TypeIcon = MEDIA_TYPE_ICON[entry.item.type];
  const rating = entry.rating;
  const side = sideFigure(entry);
  const bar = entry.status === 'IN_PROGRESS' && (isEpisodic(entry.item.type) || entry.item.type === 'BOOK') && progress.percent != null;

  return (
    <article className="group/tile relative flex flex-col gap-2.5">
      <div className="relative overflow-hidden rounded-md shadow-sm ring-1 ring-border transition-[transform,box-shadow] duration-200 ease-out group-hover/tile:-translate-y-0.5 group-hover/tile:shadow-lg group-hover/tile:ring-primary/45 group-has-[a:focus-visible]/tile:ring-2 group-has-[a:focus-visible]/tile:ring-ring group-has-[a:focus-visible]/tile:ring-offset-2 group-has-[a:focus-visible]/tile:ring-offset-background motion-reduce:transition-none motion-reduce:group-hover/tile:translate-y-0">
        <MediaCover item={entry.item} className="rounded-none" />
        {bar && <Progress overImage value={progress.percent ?? 0} aria-label={progress.label} className="absolute inset-x-0 bottom-0" />}
        {rating != null && (
          <Badge variant="overlay" className="pointer-events-none absolute left-2 top-2 z-[5]">
            <Star aria-hidden className="fill-current text-primary" /><span className="sr-only">Sua nota </span>{rating}
          </Badge>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-1 px-0.5">
        <h3 className="line-clamp-2 text-sm font-medium leading-5 [text-wrap:pretty]">
          <Link to={entryPath(entry)} className="after:absolute after:inset-0 focus-visible:outline-none">{entry.item.title}</Link>
        </h3>
        <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <TypeIcon aria-hidden className="size-3.5 shrink-0" />
          <span>{MEDIA_TYPE_LABEL[entry.item.type].label}</span>
          {entry.item.releaseYear && <><span aria-hidden>·</span><span className="tabular-nums">{entry.item.releaseYear}</span></>}
        </p>
        <p className="flex min-w-0 items-center text-xs">
          <EntryStatus entry={entry} className="min-w-0" />
          {side && <span className="ml-auto whitespace-nowrap pl-1.5 tabular-nums text-muted-foreground" title={progress.label}>{side}</span>}
        </p>
      </div>
      <EntryMarks entry={entry} overCover collect
        className="absolute right-2 top-2 z-10 transition-transform duration-200 ease-out group-hover/tile:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover/tile:translate-y-0" />
    </article>
  );
}

/** Minha lista as a grid of posters: two columns on a phone. */
export function LibraryGrid({ entries }: { entries: LibraryEntry[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(10rem,1fr))]">
      {entries.map(entry => <PosterCard key={entry.id} entry={entry} />)}
    </div>
  );
}
