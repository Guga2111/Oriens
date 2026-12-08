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
import { libraryFilterSections } from '@/components/entertainment/LibraryFilterSections';
import { LibraryTable } from '@/components/entertainment/LibraryTable';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { useLibrary, useLibrarySize } from '@/hooks/useEntertainment';
import { useProductToday } from '@/hooks/useProductToday';
import {
  LIBRARY_SORTS, NO_LIBRARY_FILTERS, activeLibraryFilterCount, libraryStateFromParams, libraryStateToParams,
  type LibraryState, type LibraryView,
} from '@/lib/entertainment';

const VIEWS = [
  { value: 'table', label: 'Tabela', icon: List },
  { value: 'grid', label: 'Capas', icon: LayoutGrid },
] as const;

function LibraryLoading() {
  return (
    <div role="status">
      <span className="sr-only">Carregando sua lista…</span>
      <ul aria-hidden className="divide-y rounded-lg border bg-card">
        {Array.from({ length: 8 }, (_, row) => (
          <li key={row} className="flex items-center gap-3 p-3">
            <Skeleton className="h-[2.625rem] w-7 motion-reduce:animate-none" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-[45%] motion-reduce:animate-none" />
              <Skeleton className="h-3 w-1/4 motion-reduce:animate-none" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Minha lista: the library with filters, ordering and the table or poster view, all kept in the URL so a reload or a
 * shared link opens the same list.
 */
export default function EntertainmentLibraryPage() {
  const [params, setParams] = useSearchParams();
  const state = libraryStateFromParams(params);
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
  if (library.isPending) body = <LibraryLoading />;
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
          description="Refine a sua lista por tipo, estado, marcas, nota e datas."
          sections={libraryFilterSections({ filters: state.filters, onChange: change => update({ filters: { ...state.filters, ...change } }) })} />
        <SegmentedControl label="Visualização" options={VIEWS} value={state.view} onChange={(view: LibraryView) => update({ view })} />
      </HeaderActions>
      {body}
    </EntertainmentPage>
  );
}
