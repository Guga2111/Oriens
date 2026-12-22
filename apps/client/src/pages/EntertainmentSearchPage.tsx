import { useSearchParams } from 'react-router';
import { Layers2, ListFilter, RefreshCw, Search, TriangleAlert } from 'lucide-react';
import { HeaderActions } from '@/components/common/HeaderActions';
import { HeaderFilterPanel } from '@/components/common/HeaderFilterPanel';
import { EntertainmentPage } from '@/components/entertainment/EntertainmentPage';
import { DiscoverResults } from '@/components/entertainment/discover/DiscoverResults';
import { discoverFilterSections } from '@/components/entertainment/discover/DiscoverFilterSections';
import { ListLoading } from '@/components/entertainment/ListLoading';
import { SearchResultGroup } from '@/components/entertainment/SearchResults';
import { MEDIA_TYPE_ICON } from '@/components/entertainment/mediaTypeIcons';
import { TaskFilterOptions } from '@/components/tasks/TaskFilterFields';
import { badgeVariants } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { useCatalogSearch, useDiscoverSources } from '@/hooks/useEntertainment';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import {
  MEDIA_TYPES, MEDIA_TYPE_LABEL, SEARCH_DEBOUNCE_MS, SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH, searchTerm, searchTypesFromParams,
} from '@/lib/entertainment';
import {
  NO_DISCOVER_FILTERS, activeDiscoverCount, discoverFromParams, discoverToParams, fitDiscover, type DiscoverFilters,
} from '@/lib/entertainment-discover';
import { cn } from '@/lib/utils';
import type { MediaType } from '@/types/entertainment';

const TYPE_LABELS = Object.fromEntries(MEDIA_TYPES.map(type => [type, { label: MEDIA_TYPE_LABEL[type].plural }])) as Record<MediaType, { label: string }>;

/**
 * Buscar: one field searches movies, series, anime, games and books at once, 400 ms after the last keystroke and from
 * 2 characters on. Descobrir, beside the field, browses one type's source by filters instead; touching a filter shows
 * it, typing goes back to the search. The term, the type filter and every Descobrir filter live in the URL, so a
 * reload or coming back from an item keeps them.
 */
export default function EntertainmentSearchPage() {
  const [params, setParams] = useSearchParams();
  const draft = params.get('q') ?? '';
  const types = searchTypesFromParams(params);
  const term = searchTerm(useDebouncedValue(draft, SEARCH_DEBOUNCE_MS));
  const discovery = discoverFromParams(params);
  // While Descobrir is shown the term stays in the field, but the unified search waits for the next keystroke.
  const search = useCatalogSearch(discovery.open ? '' : term, types);
  const sources = useDiscoverSources();
  const sourceOf = (type: MediaType) => sources.data?.find(source => source.type === type);
  const source = sourceOf(discovery.filters.type);
  const filters = source ? fitDiscover(discovery.filters, source.capabilities) : discovery.filters;
  const discoverCount = activeDiscoverCount(filters);

  const update = (next: { q?: string; types?: MediaType[] }) => {
    const query = new URLSearchParams();
    const q = next.q ?? draft;
    if (q) query.set('q', q);
    (next.types ?? types).forEach(type => query.append('type', type));
    setParams(discoverToParams(query, filters, next.q === undefined && discovery.open), { replace: true });
  };
  const setDiscover = (next: DiscoverFilters, open: boolean) => setParams(discoverToParams(params, next, open), { replace: true });
  const changeDiscover = (change: Partial<DiscoverFilters>) => {
    const next = { ...filters, ...change };
    const other = change.type && change.type !== filters.type ? sourceOf(change.type) : undefined;
    setDiscover(other ? fitDiscover(next, other.capabilities) : next, true);
  };
  const clearDiscover = () => setDiscover(NO_DISCOVER_FILTERS, false);

  const groups = search.data?.groups.filter(group => group.status !== 'OK' || group.items.length > 0) ?? [];
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);

  let body;
  if (discovery.open) body = (
    <DiscoverResults filters={filters} source={source} onChange={changeDiscover} onClear={clearDiscover}
      onClose={() => setDiscover(filters, false)} />
  );
  else if (term.length < SEARCH_MIN_LENGTH) body = (
    <p className="mt-6 text-sm text-muted-foreground">Digite pelo menos 2 caracteres para buscar em filmes, séries, animes, jogos e livros.</p>
  );
  else if (search.isPending) body = <div className="mt-6"><ListLoading label="Carregando resultados…" rows={6} /></div>;
  else if (search.isError) body = (
    <Empty role="alert" className="mt-6 border border-solid">
      <EmptyHeader>
        <EmptyMedia variant="icon"><TriangleAlert aria-hidden /></EmptyMedia>
        <EmptyTitle>Não foi possível carregar a busca</EmptyTitle>
        <EmptyDescription>As fontes externas não responderam. Seus registros estão salvos e voltam assim que a conexão for restabelecida.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button type="button" disabled={search.isFetching} onClick={() => void search.refetch()}><RefreshCw aria-hidden />Tentar de novo</Button>
      </EmptyContent>
    </Empty>
  );
  else if (groups.length === 0) body = (
    <Empty className="mt-6 border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon"><Search aria-hidden /></EmptyMedia>
        <EmptyTitle>Nada encontrado para “{term}”</EmptyTitle>
        <EmptyDescription>Confira a grafia ou tente o título original. A busca cobre filmes, séries, animes, jogos e livros ao mesmo tempo.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
  else body = groups.map(group => (
    <SearchResultGroup key={group.type} group={group} retrying={search.isFetching} onRetry={() => void search.refetch()} />
  ));

  return (
    <EntertainmentPage title="Buscar">
      <HeaderActions>
        <HeaderFilterPanel count={types.length} onClear={() => update({ types: [] })} description="Escolha os tipos em que buscar."
          sections={[{
            id: 'type', label: 'Tipo', icon: Layers2, count: types.length,
            fields: <TaskFilterOptions label="Tipo" options={MEDIA_TYPES} labels={TYPE_LABELS} selected={types}
              icon={type => { const Icon = MEDIA_TYPE_ICON[type]; return <Icon aria-hidden className="size-4 text-muted-foreground" />; }}
              onChange={selected => update({ types: selected })} />,
          }]} />
      </HeaderActions>
      <div className="flex items-center gap-2">
        <div role="search" className="relative min-w-0 flex-1">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" aria-label="Buscar filmes, séries, animes, jogos e livros" value={draft} maxLength={SEARCH_MAX_LENGTH} autoComplete="off"
            placeholder="Ex.: Frieren, Ruptura, Hades, Torto Arado" className="pl-9 [&::-webkit-search-cancel-button]:hidden"
            onChange={event => update({ q: event.target.value })} />
        </div>
        <HeaderFilterPanel expanded wide title="Descobrir" count={discoverCount} onClear={clearDiscover}
          description="Descubra títulos de uma fonte por gênero, lançamento, nota e outros filtros que ela aceita."
          sections={discoverFilterSections({ filters, capabilities: source?.capabilities ?? null, onChange: changeDiscover })}
          trigger={(
            <Button type="button" variant="outline" className="shrink-0">
              <ListFilter aria-hidden />Descobrir
              {discoverCount > 0 && <>
                <span aria-hidden className={cn(badgeVariants(), '-ml-0.5 flex h-4 min-w-4 justify-center px-0.5 py-0 tabular-nums')}>{discoverCount}</span>
                <span className="sr-only">, {discoverCount} {discoverCount === 1 ? 'filtro ativo' : 'filtros ativos'}</span>
              </>}
            </Button>
          )} />
      </div>
      <p role="status" className="sr-only">
        {!discovery.open && search.isSuccess && term.length >= SEARCH_MIN_LENGTH ? `${total} ${total === 1 ? 'resultado' : 'resultados'} para “${term}”` : ''}
      </p>
      {body}
    </EntertainmentPage>
  );
}
