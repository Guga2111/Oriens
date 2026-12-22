import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { LayoutGrid, List, ListFilter, RefreshCw, RotateCcw, Search, TriangleAlert } from 'lucide-react';
import { PopcornIcon } from '@phosphor-icons/react/dist/csr/Popcorn';
import { ExploreSortMenu } from '@/components/all-data/ExploreSort';
import { HeaderActions } from '@/components/common/HeaderActions';
import { HeaderFilterPanel } from '@/components/common/HeaderFilterPanel';
import { HeaderSearch } from '@/components/common/HeaderSearch';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { EntertainmentPage } from '@/components/entertainment/EntertainmentPage';
import { LibraryGrid } from '@/components/entertainment/LibraryGrid';
import { ListLoading } from '@/components/entertainment/ListLoading';
import { libraryFilterSections } from '@/components/entertainment/LibraryFilterSections';
import { LibraryTable } from '@/components/entertainment/LibraryTable';
import { PickButton } from '@/components/entertainment/pick/PickDialog';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { useLibrary, useLibrarySize } from '@/hooks/useEntertainment';
import { useCollections } from '@/hooks/useEntertainmentCollections';
import { useProductToday } from '@/hooks/useProductToday';
import {
  LIBRARY_SORTS, NO_LIBRARY_FILTERS, activeLibraryFilterCount, libraryStateFromParams, libraryStateToParams,
  type LibraryState, type LibraryView,
} from '@/lib/entertainment';
import type { MediaCollection } from '@/types/entertainment';

const VIEWS = [
  { value: 'table', label: 'Tabela', icon: List },
  { value: 'grid', label: 'Capas', icon: LayoutGrid },
] as const;

/**
 * Minha lista: the library with filters, ordering and the table or poster view, all kept in the URL so a reload or a
 * shared link opens the same list.
 */
/** A link to a collection that no longer exists (or is not loaded as the account's) opens the whole list. */
function knownCollection(state: LibraryState, collections: MediaCollection[] | undefined): LibraryState {
  const id = state.filters.collection;
  if (id == null || !collections || collections.some(collection => collection.id === id)) return state;
  return { ...state, filters: { ...state.filters, collection: null } };
}

export default function EntertainmentLibraryPage() {
  const [params, setParams] = useSearchParams();
  const collections = useCollections();
  const state = knownCollection(libraryStateFromParams(params), collections.data);
  const today = useProductToday();
  const library = useLibrary(state, today);
  const size = useLibrarySize();
  const [search, setSearch] = useState({ query: state.query, draft: state.query, open: Boolean(state.query) });
  if (search.query !== state.query) setSearch({ query: state.query, draft: state.query, open: Boolean(state.query) || search.open });

  const update = (patch: Partial<LibraryState>) => setParams(libraryStateToParams({ ...state, ...patch }), { replace: true });
  const filterCount = activeLibraryFilterCount(state.filters);
  const clearFilters = () => update({ filters: NO_LIBRARY_FILTERS, query: '' });
  const sorting = {
    order: { sortBy: state.sortBy, direction: state.direction },
    onChange: (order: { sortBy: LibraryState['sortBy']; direction: LibraryState['direction'] }) => update(order),
  };

  const entries = library.data?.pages.flatMap(page => page.content) ?? [];
  const shown = library.data?.pages[0]?.totalElements ?? 0;
  const total = size.data ?? shown;
  const filtered = filterCount > 0 || Boolean(state.query);

  let body;
  if (library.isPending) body = <ListLoading label="Carregando sua lista…" rows={8} />;
  else if (library.isError) body = (
    <Empty role="alert" className="border border-solid">
      <EmptyHeader>
        <EmptyMedia variant="icon"><TriangleAlert aria-hidden /></EmptyMedia>
        <EmptyTitle>Não foi possível carregar sua lista</EmptyTitle>
        <EmptyDescription>As fontes externas não responderam. Seus registros estão salvos e voltam assim que a conexão for restabelecida.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button type="button" onClick={() => void library.refetch()}><RefreshCw aria-hidden />Tentar de novo</Button></EmptyContent>
    </Empty>
  );
  else if (entries.length === 0 && !filtered) body = (
    <Empty className="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon"><PopcornIcon aria-hidden weight="fill" /></EmptyMedia>
        <EmptyTitle>Nada na sua lista ainda</EmptyTitle>
        <EmptyDescription>Tudo o que você adicionar pela busca aparece aqui, com filtros por tipo, estado e nota.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button asChild><Link to="/entertainment/search"><Search aria-hidden />Buscar títulos</Link></Button></EmptyContent>
    </Empty>
  );
  else if (entries.length === 0) body = (
    <Empty className="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon"><ListFilter aria-hidden /></EmptyMedia>
        <EmptyTitle>Nenhum item com estes filtros</EmptyTitle>
        <EmptyDescription>Tente remover um filtro ou buscar outro título.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button type="button" variant="outline" onClick={clearFilters}><RotateCcw aria-hidden />Limpar filtros</Button></EmptyContent>
    </Empty>
  );
  else body = (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-sm tabular-nums text-muted-foreground">
          Mostrando {shown} de {total} {total === 1 ? 'item' : 'itens'}, fixados primeiro
        </p>
        <ExploreSortMenu columns={LIBRARY_SORTS} sorting={sorting} hint="Progresso compara só itens do mesmo tipo." />
      </div>
      {state.view === 'grid' ? <LibraryGrid entries={entries} /> : <LibraryTable entries={entries} sorting={sorting} />}
      {library.hasNextPage && (
        <Button type="button" variant="outline" className="mx-auto mt-4" disabled={library.isFetchingNextPage} onClick={() => void library.fetchNextPage()}>
          {library.isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}
        </Button>
      )}
    </>
  );

  return (
    <EntertainmentPage title="Minha lista">
      <HeaderActions>
        <HeaderSearch label="Buscar na lista" inputLabel="Buscar na lista" placeholder="Buscar na lista"
          value={search.draft} onChange={draft => setSearch({ ...search, draft })}
          open={search.open} onOpenChange={open => setSearch({ ...search, open })}
          onSubmit={() => update({ query: search.draft.trim() })} onClear={() => { if (state.query) update({ query: '' }); }} />
        <HeaderFilterPanel expanded count={filterCount} onClear={() => update({ filters: NO_LIBRARY_FILTERS })}
          description="Refine a sua lista por tipo, estado, marcas, nota, datas e coleção."
          sections={libraryFilterSections({ filters: state.filters, collections: collections.data ?? [], onChange: change => update({ filters: { ...state.filters, ...change } }) })} />
        <SegmentedControl label="Visualização" options={VIEWS} value={state.view} onChange={(view: LibraryView) => update({ view })} />
        <PickButton />
      </HeaderActions>
      {body}
    </EntertainmentPage>
  );
}
