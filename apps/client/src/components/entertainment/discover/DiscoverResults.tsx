import { useId } from 'react';
import { Link } from 'react-router';
import { Calendar, ListFilter, Plus, RefreshCw, RotateCcw, Tag, TriangleAlert } from 'lucide-react';
import { ExploreSortMenu } from '@/components/all-data/ExploreSort';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useDiscover } from '@/hooks/useEntertainment';
import { apiError } from '@/lib/api-error';
import { MEDIA_TYPE_LABEL, entryPath } from '@/lib/entertainment';
import { activeDiscoverCount, discoverApiParams, discoverOrderLabel, type DiscoverFilters } from '@/lib/entertainment-discover';
import { ratingSource } from '@/lib/entertainment-item';
import type { DiscoverOrder, DiscoverSource, SearchItem } from '@/types/entertainment';
import { EntryStatus } from '../EntryStatus';
import { ExternalRatingChip } from '../ExternalRatingChip';
import { ListLoading } from '../ListLoading';
import { MediaCover } from '../MediaCover';
import { PropertyChip } from '../PropertyChip';
import { useAddResult } from '../useAddResult';
import { MEDIA_TYPE_ICON } from '../mediaTypeIcons';

/**
 * A discovered title as a card: the cover, then the title and its chips. One already in the list shows its state and
 * opens its page; any other offers Adicionar over the cover, on hover or focus (always on a phone). The source's
 * score is its own chip, named after the source, never the personal rating.
 */
function DiscoverCard({ item }: { item: SearchItem }) {
  const { pending, onAdd } = useAddResult(item);
  const TypeIcon = MEDIA_TYPE_ICON[item.type];
  const { entry } = item;
  const type = MEDIA_TYPE_LABEL[item.type].label;

  return (
    <article className="group/card relative flex min-w-0 flex-col overflow-hidden rounded-lg border bg-card text-card-foreground transition-colors duration-[120ms] ease-out hover:border-foreground/20 motion-reduce:transition-none">
      <MediaCover item={item} className="rounded-none" />
      {!entry && (
        <div className="absolute right-2 top-2 z-10 flex gap-1.5 transition-opacity duration-[120ms] ease-out motion-reduce:transition-none md:opacity-0 md:group-focus-within/card:opacity-100 md:group-hover/card:opacity-100">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="outline" size="icon" disabled={pending} aria-label={`Adicionar ${item.title} à lista`}
                className="border-border bg-card shadow-sm" onClick={() => void onAdd()}>
                <Plus aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Adicionar à lista</TooltipContent>
          </Tooltip>
        </div>
      )}
      <div className="flex min-w-0 flex-col gap-2 px-3 pb-3 pt-2.5">
        <h3 className="line-clamp-2 text-sm font-medium leading-5 [overflow-wrap:break-word]">
          {entry ? (
            <Link to={entryPath(entry)}
              className="after:absolute after:inset-0 after:z-[1] after:rounded-[inherit] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
              {item.title}
            </Link>
          ) : item.title}
        </h3>
        <ul className="relative z-10 flex flex-wrap gap-1.5">
          {entry && (
            <li className="max-w-full">
              <Badge variant="chip" className="max-w-full"><span className="sr-only">Na biblioteca: </span><EntryStatus entry={entry} className="min-w-0" /></Badge>
            </li>
          )}
          <PropertyChip icon={TypeIcon} label={`Tipo: ${type}`}>{type}</PropertyChip>
          {!entry && item.releaseYear != null && (
            <PropertyChip icon={Calendar} label={`Lançamento: ${item.releaseYear}`}>{item.releaseYear}</PropertyChip>
          )}
          {item.externalRating != null && <li><ExternalRatingChip type={item.type} rating={item.externalRating} /></li>}
        </ul>
      </div>
    </article>
  );
}

function SourceAlert({ title, text, retrying, onRetry }: { title: string; text: string; retrying?: boolean; onRetry?: () => void }) {
  return (
    <Alert variant="destructive" className="bg-card text-sm dark:border-destructive/50">
      <TriangleAlert aria-hidden className="size-4" />
      <AlertTitle className="text-xs leading-none">{title}</AlertTitle>
      <AlertDescription>
        <p className="text-muted-foreground">{text}</p>
        {onRetry && (
          <Button type="button" variant="outline" size="sm" className="mt-3 text-foreground" disabled={retrying} onClick={onRetry}>
            <RefreshCw aria-hidden />Tentar de novo
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

type Discovery = ReturnType<typeof useDiscover>;

/** The state of the page under the heading: loading, the source's notice, the subject prompt, empty or the cards. */
function DiscoverBody({ filters, source, discover, onClear }: {
  filters: DiscoverFilters; source: DiscoverSource | undefined; discover: Discovery; onClear: () => void;
}) {
  const sourceName = ratingSource(filters.type);
  const fallback = `${MEDIA_TYPE_LABEL[filters.type].plural} indisponíveis no momento.`;
  const retry = () => void discover.refetch();
  if (!source) return <ListLoading label="Carregando filtros…" rows={6} />;
  if (!source.capabilities) return (
    <SourceAlert title={source.message ?? fallback} text={`A conexão com o ${sourceName} não está configurada. A busca dos outros tipos continua.`} />
  );
  if (waitsForGenre(filters, source)) return (
    <Empty className="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon"><Tag aria-hidden /></EmptyMedia>
        <EmptyTitle>Escolha um assunto</EmptyTitle>
        <EmptyDescription>O Google Books descobre livros por um assunto de cada vez. Escolha um em Gêneros, no painel Descobrir.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
  if (discover.isPending) return <ListLoading label="Carregando resultados…" rows={6} />;
  const failure = discover.isError ? apiError(discover.error) : null;
  if (failure?.code === 'TEMPORARILY_UNAVAILABLE') return (
    <SourceAlert title={failure.message ?? fallback} text={`O ${sourceName} não respondeu a tempo. Seus registros estão salvos.`}
      retrying={discover.isFetching} onRetry={retry} />
  );
  if (failure) return (
    <Empty role="alert" className="border border-solid">
      <EmptyHeader>
        <EmptyMedia variant="icon"><TriangleAlert aria-hidden /></EmptyMedia>
        <EmptyTitle>Não foi possível carregar a descoberta</EmptyTitle>
        <EmptyDescription>As fontes externas não responderam. Seus registros estão salvos e voltam assim que a conexão for restabelecida.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button type="button" disabled={discover.isFetching} onClick={retry}><RefreshCw aria-hidden />Tentar de novo</Button></EmptyContent>
    </Empty>
  );
  const items = discover.data?.pages.flatMap(page => page.items) ?? [];
  // A page can come back empty after the source's cut (series that are anime, say) and still have a next one.
  if (items.length === 0 && !discover.hasNextPage) return (
    <Empty className="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon"><ListFilter aria-hidden /></EmptyMedia>
        <EmptyTitle>Nada com estes filtros</EmptyTitle>
        <EmptyDescription>Tente remover um filtro, abrir a faixa de nota ou escolher outra década.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button type="button" variant="outline" onClick={onClear}><RotateCcw aria-hidden />Limpar filtros</Button></EmptyContent>
    </Empty>
  );
  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3 max-md:grid-cols-2 max-md:gap-2.5">
        {items.map(item => <DiscoverCard key={`${item.ref.provider}:${item.ref.externalId}`} item={item} />)}
      </div>
      {discover.isFetchNextPageError && (
        <p role="alert" className="mt-4 text-center text-sm text-muted-foreground">Não foi possível carregar mais resultados.</p>
      )}
      {discover.hasNextPage && (
        <Button type="button" variant="outline" className="mx-auto mt-4 flex" disabled={discover.isFetchingNextPage} onClick={() => void discover.fetchNextPage()}>
          {discover.isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}
        </Button>
      )}
    </>
  );
}

/** Google Books has no query without a subject: until one is chosen there is nothing to ask. */
const waitsForGenre = (filters: DiscoverFilters, source: DiscoverSource | undefined) =>
  Boolean(source?.capabilities?.genreRequired && filters.genres.length === 0);

/** "2 filtros ativos, ordem por nota TMDB", with ", crescente" for an ascending order. */
function summary(filters: DiscoverFilters, order: DiscoverOrder | null) {
  const count = activeDiscoverCount(filters);
  const ordered = order ? `, ordem por ${discoverOrderLabel(order, filters.type).toLowerCase()}` : '';
  return `${count} ${count === 1 ? 'filtro ativo' : 'filtros ativos'}${ordered}${order && filters.direction === 'ASC' ? ', crescente' : ''}`;
}

/**
 * Descobrir in Buscar: the chosen type's source browsed by the panel's filters, a page of the source at a time, in
 * the order picked here. A source without a key or that failed is a notice with Tentar de novo; nothing retries alone.
 */
export function DiscoverResults({ filters, source, onChange, onClear, onClose }: {
  filters: DiscoverFilters;
  source: DiscoverSource | undefined;
  onChange: (update: Partial<DiscoverFilters>) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const headingId = useId();
  const can = source?.capabilities ?? null;
  const discover = useDiscover(can && !waitsForGenre(filters, source) ? discoverApiParams(filters) : null);
  const order: DiscoverOrder | null = filters.order ?? can?.orders[0] ?? null;

  return (
    <section aria-labelledby={headingId} className="mt-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 id={headingId} className="text-base font-semibold leading-6 tracking-[-0.01em]">Descobrir</h2>
        <span aria-live="polite" className="text-xs text-muted-foreground">{summary(filters, order)}</span>
        <div className="ml-auto flex items-center gap-1">
          {can && order && (
            <ExploreSortMenu directions={can.direction}
              columns={can.orders.map(field => ({ field, label: discoverOrderLabel(field, filters.type), firstDirection: 'DESC' as const }))}
              sorting={{ order: { sortBy: order, direction: filters.direction }, onChange: next => onChange({ order: next.sortBy, direction: next.direction }) }} />
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>Voltar para a busca</Button>
        </div>
      </div>
      <DiscoverBody filters={filters} source={source} discover={discover} onClear={onClear} />
    </section>
  );
}
