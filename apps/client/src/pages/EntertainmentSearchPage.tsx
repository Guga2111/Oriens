import { useSearchParams } from 'react-router';
import { Layers2, RefreshCw, Search, TriangleAlert } from 'lucide-react';
import { HeaderActions } from '@/components/common/HeaderActions';
import { HeaderFilterPanel } from '@/components/common/HeaderFilterPanel';
import { EntertainmentPage } from '@/components/entertainment/EntertainmentPage';
import { ListLoading } from '@/components/entertainment/ListLoading';
import { SearchResultGroup } from '@/components/entertainment/SearchResults';
import { MEDIA_TYPE_ICON } from '@/components/entertainment/mediaTypeIcons';
import { TaskFilterOptions } from '@/components/tasks/TaskFilterFields';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { useCatalogSearch } from '@/hooks/useEntertainment';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import {
  MEDIA_TYPES, MEDIA_TYPE_LABEL, SEARCH_DEBOUNCE_MS, SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH, searchTerm, searchTypesFromParams,
} from '@/lib/entertainment';
import type { MediaType } from '@/types/entertainment';

const TYPE_LABELS = Object.fromEntries(MEDIA_TYPES.map(type => [type, { label: MEDIA_TYPE_LABEL[type].plural }])) as Record<MediaType, { label: string }>;

/**
 * Buscar: one field searches movies, series, anime, games and books at once, 400 ms after the last keystroke and from
 * 2 characters on. The term and the type filter live in the URL, so coming back from an item keeps the results.
 */
export default function EntertainmentSearchPage() {
  const [params, setParams] = useSearchParams();
  const draft = params.get('q') ?? '';
  const types = searchTypesFromParams(params);
  const term = searchTerm(useDebouncedValue(draft, SEARCH_DEBOUNCE_MS));
  const search = useCatalogSearch(term, types);

  const update = (next: { q?: string; types?: MediaType[] }) => {
    const query = new URLSearchParams();
    const q = next.q ?? draft;
    if (q) query.set('q', q);
    (next.types ?? types).forEach(type => query.append('type', type));
    setParams(query, { replace: true });
  };

  const groups = search.data?.groups.filter(group => group.status !== 'OK' || group.items.length > 0) ?? [];
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);

  let body;
  if (term.length < SEARCH_MIN_LENGTH) body = (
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
      <div role="search" className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" aria-label="Buscar filmes, séries, animes, jogos e livros" value={draft} maxLength={SEARCH_MAX_LENGTH} autoComplete="off"
          placeholder="Ex.: Frieren, Ruptura, Hades, Torto Arado" className="pl-9 [&::-webkit-search-cancel-button]:hidden"
          onChange={event => update({ q: event.target.value })} />
      </div>
      <p role="status" className="sr-only">
        {search.isSuccess && term.length >= SEARCH_MIN_LENGTH ? `${total} ${total === 1 ? 'resultado' : 'resultados'} para “${term}”` : ''}
      </p>
      {body}
    </EntertainmentPage>
  );
}
