import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Play, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useRelatedWorks } from '@/hooks/useEntertainment';
import { MEDIA_TYPE_LABEL, entryPath, entryProgress, isEpisodic } from '@/lib/entertainment';
import { relationLabel } from '@/lib/entertainment-item';
import { cn } from '@/lib/utils';
import type { LibraryEntry, MediaDetail, RelatedWork, Trailer } from '@/types/entertainment';
import { EntryStatus } from '../EntryStatus';
import { MediaCover } from '../MediaCover';
import { useAddResult } from '../useAddResult';
import { ItemSection } from './ItemSection';

const TITLE = 'Franquia e trailers';
const HEADING = 'mb-2.5 text-sm font-medium leading-5';

/** The entry's state in words; a series under way also says how far it is. */
function WorkStatus({ entry }: { entry: LibraryEntry }) {
  const progress = entry.status === 'IN_PROGRESS' && isEpisodic(entry.item.type) ? entryProgress(entry) : null;
  return (
    <>
      <div className="mt-auto flex min-h-[1.6875rem] items-start pt-1.5 text-xs">
        <span className="sr-only">Na biblioteca: </span>
        <EntryStatus entry={entry} className="min-w-0" />
        {progress && <span className="whitespace-pre text-muted-foreground"><span aria-hidden>, {progress.text}</span><span className="sr-only">, {progress.label}</span></span>}
      </div>
      {progress && (
        <div aria-hidden className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
          <span className="block h-full bg-primary" style={{ width: `${progress.percent ?? 0}%` }} />
        </div>
      )}
    </>
  );
}

/**
 * One related work: how it relates, its type and year, and its state. As in Buscar, a work of the list opens its page
 * and any other offers Adicionar; the item itself only says “Você está aqui”.
 */
function WorkRow({ work, position }: { work: RelatedWork; position: number }) {
  const { item, current } = work;
  const { pending, onAdd } = useAddResult(item);
  const { entry } = item;
  const linked = entry && !current;

  return (
    <li aria-current={current ? 'page' : undefined}
      className={cn('relative flex min-w-0 gap-3 rounded-lg border p-2.5 transition-colors duration-[120ms] ease-out motion-reduce:transition-none',
        current ? 'border-dashed' : 'bg-card hover:bg-muted/50')}>
      {/* As tall as the row: the cover's 2:3 frame grows with the text beside it. */}
      <MediaCover item={item} thumbnail className="w-14 rounded-sm [&>div]:h-full" />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-xs leading-5 text-muted-foreground">{relationLabel(work.relation, position)}</p>
        <h4 className="mt-0.5 line-clamp-2 text-sm font-medium leading-5 [overflow-wrap:anywhere]">
          {linked ? (
            <Link to={entryPath(entry)}
              className="after:absolute after:inset-0 after:z-[1] after:rounded-lg focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring">
              {item.title}
            </Link>
          ) : item.title}
        </h4>
        <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
          {MEDIA_TYPE_LABEL[item.type].label}{item.releaseYear != null && ` · ${item.releaseYear}`}
        </p>
        {current ? <p className="mt-auto pt-1.5 text-xs font-medium leading-5 text-primary">Você está aqui</p>
          : entry ? <WorkStatus entry={entry} />
          : <p className="mt-auto pt-1.5 text-xs leading-5 text-muted-foreground">Fora da sua lista</p>}
      </div>
      {!entry && !current && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="relative z-[2] -mr-0.5 -mt-0.5 h-7 w-8 shrink-0 self-start"
              disabled={pending} aria-label={`Adicionar ${item.title} à lista`} onClick={() => void onAdd()}>
              <Plus aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Adicionar à lista</TooltipContent>
        </Tooltip>
      )}
    </li>
  );
}

/** A trailer over the item's banner; the whole card opens it on YouTube, in a new tab. */
function TrailerCard({ trailer, banner }: { trailer: Trailer; banner: string | null }) {
  return (
    <li className="relative flex min-w-0 flex-col overflow-hidden rounded-lg border bg-card text-card-foreground transition-colors duration-[120ms] ease-out hover:border-foreground/20 motion-reduce:transition-none">
      <div className="relative grid aspect-video w-full place-items-center overflow-hidden bg-muted">
        {banner && <img src={banner} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />}
        <Badge variant="play" aria-hidden className="relative"><Play /></Badge>
      </div>
      <a href={trailer.url} target="_blank" rel="noopener noreferrer"
        className="px-3 py-2 text-sm font-medium leading-5 [overflow-wrap:anywhere] after:absolute after:inset-0 after:z-[1] after:rounded-lg focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">
        {trailer.title}<span className="sr-only">, abre no YouTube em nova aba</span>
      </a>
    </li>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return <div className="[&+&]:mt-6"><h3 className={HEADING}>{title}</h3>{children}</div>;
}

/**
 * Franquia e trailers of a movie, series or anime: the franchise or the related works, then the trailers. Nothing
 * shows while loading, and a block without content, or the whole section, never appears. A source failure stays inside
 * the section. Games and books have no such section.
 */
export function RelatedWorks({ entry, media }: { entry: LibraryEntry; media: MediaDetail }) {
  const query = useRelatedWorks(entry.id, media.type === 'MOVIE' || isEpisodic(media.type));
  if (query.data) {
    const { works, trailers } = query.data;
    if (works.length === 0 && trailers.length === 0) return null;
    return (
      <ItemSection title={TITLE}>
        {works.length > 0 && (
          <Block title={works[0].relation === 'FRANCHISE' ? 'Franquia' : 'Obras relacionadas'}>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(17rem,100%),1fr))] gap-2">
              {works.map((work, index) => <WorkRow key={work.item.ref.externalId} work={work} position={index + 1} />)}
            </ul>
          </Block>
        )}
        {trailers.length > 0 && (
          <Block title="Trailers">
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-3">
              {trailers.map(trailer => <TrailerCard key={trailer.url} trailer={trailer} banner={media.images?.banner ?? null} />)}
            </ul>
          </Block>
        )}
      </ItemSection>
    );
  }
  if (!query.isError) return null;
  return (
    <ItemSection title={TITLE}>
      <p role="alert" className="text-xs leading-5 text-muted-foreground">
        Não foi possível consultar a franquia e os trailers no TMDB.{' '}
        <Button type="button" variant="link" className="h-auto p-0 text-xs max-md:min-h-0 max-md:min-w-0" disabled={query.isFetching}
          onClick={() => void query.refetch()}>Tentar de novo</Button>
      </p>
    </ItemSection>
  );
}
