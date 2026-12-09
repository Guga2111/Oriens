import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { BookOpen, Check, Hourglass, Pin, Timer } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { useLibraryActions, usePendingEntryIds } from '@/hooks/useEntertainment';
import { MEDIA_TYPE_LABEL, entryPath, quickActionOf } from '@/lib/entertainment';
import { agoLabel, continueView, productDay } from '@/lib/entertainment-summary';
import { cn } from '@/lib/utils';
import type { ContinueItem, LibraryEntry, LibraryItem } from '@/types/entertainment';
import { PageDialog, SessionDialog } from '../EntryDialogs';
import { MEDIA_TYPE_ICON } from '../mediaTypeIcons';

/**
 * The 16:9 thumbnail: the banner, or the cover over a blurred copy of itself when the source has no banner; without
 * any image, the muted placeholder with the type icon.
 */
function Thumbnail({ item, children }: { item: LibraryItem; children: ReactNode }) {
  const banner = item.images?.banner ?? null;
  const cover = item.images?.cover ?? null;
  const [failed, setFailed] = useState<string | null>(null);
  const url = banner && failed !== banner ? banner : cover && failed !== cover ? cover : null;
  const Icon = MEDIA_TYPE_ICON[item.type];
  return (
    <div className="relative aspect-video w-full shrink-0 overflow-hidden bg-muted">
      {url === banner && url ? (
        <img src={url} alt={`Banner de ${item.title}`} loading="lazy" decoding="async" onError={() => setFailed(url)}
          className="size-full object-cover" />
      ) : url ? (
        <>
          <img src={url} alt="" aria-hidden loading="lazy" decoding="async" className="absolute inset-0 size-full scale-110 object-cover blur-md" />
          <img src={url} alt={`Capa de ${item.title}`} loading="lazy" decoding="async" onError={() => setFailed(url)}
            className="relative mx-auto h-full w-auto object-contain" />
        </>
      ) : (
        <div role="img" aria-label={`${item.title}, sem imagem`} className="grid size-full place-items-center text-muted-foreground">
          <Icon aria-hidden className="size-8" />
        </div>
      )}
      {children}
    </div>
  );
}

function QuickAction({ entry, waiting }: { entry: LibraryEntry; waiting: string | null }) {
  const actions = useLibraryActions();
  const busy = usePendingEntryIds().includes(entry.id);
  const [dialog, setDialog] = useState<'session' | 'page' | null>(null);
  if (waiting) return (
    <span className="flex h-7 w-full items-center justify-center gap-1.5 rounded-md border border-dashed text-[0.8125rem] text-muted-foreground">
      <Hourglass aria-hidden className="size-3.5 text-now" />{waiting}
    </span>
  );
  const kind = quickActionOf(entry);
  if (!kind) return null;
  const button = 'relative z-10 w-full';
  return (
    <>
      {kind === 'next-episode' && (
        <Button type="button" variant="outline" size="sm" className={button} disabled={busy} onClick={() => void actions.markNextEpisode(entry)}>
          <Check aria-hidden />Marcar ep. {entry.nextEpisode?.episode}
        </Button>
      )}
      {kind === 'session' && (
        <Button type="button" variant="outline" size="sm" className={button} disabled={busy} onClick={() => setDialog('session')}>
          <Timer aria-hidden />Registrar sessão
        </Button>
      )}
      {kind === 'page' && (
        <Button type="button" variant="outline" size="sm" className={button} disabled={busy} onClick={() => setDialog('page')}>
          <BookOpen aria-hidden />Atualizar página
        </Button>
      )}
      {kind === 'watched' && (
        <Button type="button" variant="outline" size="sm" className={button} disabled={busy} onClick={() => void actions.markWatched(entry)}>
          <Check aria-hidden />Marcar como assistido
        </Button>
      )}
      {dialog === 'session' && <SessionDialog entry={entry} onClose={() => setDialog(null)} />}
      {dialog === 'page' && <PageDialog entry={entry} onClose={() => setDialog(null)} />}
    </>
  );
}

/** One entry in progress: type and last activity over the thumbnail, what comes next, progress and the quick action. */
function ContinueCard({ item, today }: { item: ContinueItem; today: string }) {
  const { entry } = item;
  const view = continueView(item);
  const TypeIcon = MEDIA_TYPE_ICON[entry.item.type];
  return (
    <article className="relative flex snap-start flex-col overflow-hidden rounded-lg border bg-card text-card-foreground transition-colors duration-[120ms] ease-out hover:border-foreground/20 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring">
      <Thumbnail item={entry.item}>
        <Badge variant="overlay" className="absolute left-2 top-2 z-[1] h-5 rounded-md px-1.5 text-[0.6875rem] font-medium [&_svg]:size-3">
          <TypeIcon aria-hidden />{MEDIA_TYPE_LABEL[entry.item.type].label}
          <span aria-hidden>·</span>{agoLabel(productDay(entry.lastActivityAt), today)}
        </Badge>
        {entry.pinnedAt && (
          <Badge variant="overlay" title="Fixado" className="absolute right-2 top-2 z-[1] size-5 justify-center p-0 [&_svg]:size-3">
            <Pin aria-hidden /><span className="sr-only">Fixado</span>
          </Badge>
        )}
        {view.percent != null && (
          <Progress overImage value={view.percent} aria-label={view.caption} className="absolute inset-x-0 bottom-0 z-[1]" />
        )}
      </Thumbnail>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <h3 className="line-clamp-2 min-h-10 text-sm font-medium leading-5 [overflow-wrap:anywhere]">
          <Link to={entryPath(entry)} className="after:absolute after:inset-0 focus-visible:outline-none">{entry.item.title}</Link>
        </h3>
        <span className="truncate text-[0.8125rem] leading-5">{view.next}</span>
        <span className="flex justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate">{view.caption}</span>
          {view.percent != null && <span className="font-medium tabular-nums text-foreground">{view.percent}%</span>}
        </span>
        <div className="mt-auto pt-2"><QuickAction entry={entry} waiting={view.waiting} /></div>
      </div>
    </article>
  );
}

/** Continue de onde parou: a row of cards that scrolls sideways, pinned entries first. */
export function ContinueRow({ items, today }: { items: ContinueItem[]; today: string }) {
  return (
    <div className={cn('grid snap-x snap-proximity auto-cols-[minmax(11rem,1fr)] grid-flow-col gap-3 overflow-x-auto pb-1',
      'max-md:auto-cols-[78%]')}>
      {items.map(item => <ContinueCard key={item.entry.id} item={item} today={today} />)}
    </div>
  );
}

/** The row's placeholder while the summary loads. */
export function ContinueRowSkeleton() {
  return (
    <div aria-hidden className="grid auto-cols-[minmax(11rem,1fr)] grid-flow-col gap-3 overflow-hidden pb-1 max-md:auto-cols-[78%]">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex flex-col overflow-hidden rounded-lg border bg-card">
          <div className="aspect-video bg-muted" />
          <div className="flex flex-col gap-2 p-3">
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="h-3 w-3/5" />
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-7 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
