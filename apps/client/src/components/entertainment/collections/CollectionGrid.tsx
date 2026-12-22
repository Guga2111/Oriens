import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { MEDIA_TYPE_LABEL } from '@/lib/entertainment';
import { MOSAIC_SLOTS, collectionPath, itemCount } from '@/lib/entertainment-collections';
import type { MediaCollection } from '@/types/entertainment';
import { MediaCover } from '../MediaCover';
import { MEDIA_TYPE_ICON } from '../mediaTypeIcons';

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3';

/** The first four covers side by side, with muted slots after them; decorative, since the card names its items. */
function Mosaic({ collection }: { collection: MediaCollection }) {
  const empty = Math.max(0, MOSAIC_SLOTS - collection.covers.length);
  return (
    <div aria-hidden className="grid grid-cols-4 gap-0.5 bg-muted">
      {collection.covers.map((item, index) => (
        <MediaCover key={`${item.id}-${index}`} item={item} thumbnail className="rounded-none" />
      ))}
      {Array.from({ length: empty }, (_, slot) => <div key={slot} className="aspect-[2/3] border bg-muted" />)}
    </div>
  );
}

function CollectionCard({ collection }: { collection: MediaCollection }) {
  return (
    <article className="relative flex min-w-0 flex-col overflow-hidden rounded-lg border bg-card text-card-foreground transition-colors duration-[120ms] ease-out hover:border-foreground/20 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring">
      <Mosaic collection={collection} />
      <div className="flex min-w-0 flex-col gap-1 px-4 pb-4 pt-3">
        <h2 className="text-lg font-medium leading-7 [overflow-wrap:anywhere]">
          <Link to={collectionPath(collection)} className="after:absolute after:inset-0 after:z-[1] focus-visible:outline-none">{collection.name}</Link>
        </h2>
        <span className="truncate text-sm text-muted-foreground">{itemCount(collection.itemCount)}</span>
        {collection.types.length > 0 && (
          <ul aria-label="Tipos na coleção" className="mt-2 flex flex-wrap gap-1.5">
            {collection.types.map(type => {
              const Icon = MEDIA_TYPE_ICON[type];
              return (
                <li key={type}>
                  <Badge variant="chip"><Icon aria-hidden className="text-muted-foreground" />{MEDIA_TYPE_LABEL[type].plural}</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </article>
  );
}

/** Coleções as cards: the mosaic, the name (a link to the collection), the count and the types inside. */
export function CollectionGrid({ collections }: { collections: MediaCollection[] }) {
  return <div className={GRID}>{collections.map(collection => <CollectionCard key={collection.id} collection={collection} />)}</div>;
}

export function CollectionGridLoading() {
  return (
    <div role="status">
      <span className="sr-only">Carregando coleções…</span>
      <div aria-hidden className={GRID}>
        {Array.from({ length: 3 }, (_, card) => (
          <div key={card} className="overflow-hidden rounded-lg border bg-card">
            <Skeleton className="aspect-[8/3] w-full rounded-none motion-reduce:animate-none" />
            <div className="px-4 pb-4 pt-3"><Skeleton className="h-4 w-3/5 motion-reduce:animate-none" /></div>
          </div>
        ))}
      </div>
    </div>
  );
}
