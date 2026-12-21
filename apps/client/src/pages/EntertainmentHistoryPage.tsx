import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Calendar, History, Layers2, RefreshCw, Search, TriangleAlert } from 'lucide-react';
import { HeaderActions } from '@/components/common/HeaderActions';
import { HeaderFilterPanel, type HeaderFilterSection } from '@/components/common/HeaderFilterPanel';
import { HeaderSearch } from '@/components/common/HeaderSearch';
import { EntertainmentPage } from '@/components/entertainment/EntertainmentPage';
import { HistoryList } from '@/components/entertainment/history/HistoryList';
import { Choice } from '@/components/entertainment/LibraryFilterFields';
import { ListLoading } from '@/components/entertainment/ListLoading';
import { MEDIA_TYPE_ICON } from '@/components/entertainment/mediaTypeIcons';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { useHistory } from '@/hooks/useEntertainment';
import { useProductToday } from '@/hooks/useProductToday';
import { MEDIA_TYPES, MEDIA_TYPE_LABEL } from '@/lib/entertainment';
import {
  DEFAULT_HISTORY_PERIOD, HISTORY_PERIODS, activeHistoryFilterCount, historyStateFromParams, historyStateToParams,
  type HistoryState,
} from '@/lib/entertainment-history';
import type { MediaType } from '@/types/entertainment';

type TypeChoice = MediaType | 'all';
const TYPE_CHOICES: readonly (readonly [TypeChoice, string])[] = [
  ['all', 'Todos os tipos'], ...MEDIA_TYPES.map(type => [type, MEDIA_TYPE_LABEL[type].plural] as const),
];

function historySections(state: HistoryState, update: (patch: Partial<HistoryState>) => void): HeaderFilterSection[] {
  return [
    { id: 'period', label: 'Período', icon: Calendar, count: Number(state.period !== DEFAULT_HISTORY_PERIOD),
      fields: <Choice label="Período" options={HISTORY_PERIODS} value={state.period} onChange={period => update({ period })} /> },
    { id: 'type', label: 'Tipo', icon: Layers2, count: Number(state.type !== null),
      fields: <Choice label="Tipo" options={TYPE_CHOICES} value={state.type ?? 'all'}
        icon={choice => { if (choice === 'all') return null; const Icon = MEDIA_TYPE_ICON[choice]; return <Icon aria-hidden className="size-4 text-muted-foreground" />; }}
        onChange={choice => update({ type: choice === 'all' ? null : choice })} /> },
  ];
}

/**
 * Histórico: the diary of consumption by day, newest first, filtered by period, type and title (kept in the URL).
 * Editing a record's date or removing it recalculates its cycle, and the item page and the Resumo follow.
 */
export default function EntertainmentHistoryPage() {
  const [params, setParams] = useSearchParams();
  const state = historyStateFromParams(params);
  const today = useProductToday();
  const history = useHistory(state, today);
  const [search, setSearch] = useState({ query: state.query, draft: state.query, open: Boolean(state.query) });
  if (search.query !== state.query) setSearch({ query: state.query, draft: state.query, open: Boolean(state.query) || search.open });

  const update = (patch: Partial<HistoryState>) => setParams(historyStateToParams({ ...state, ...patch }), { replace: true });
  const rows = history.data?.pages.flatMap(page => page.content) ?? [];

  let body;
  if (history.isPending) body = <ListLoading label="Carregando o histórico…" rows={8} />;
  else if (history.isError) body = (
    <Empty role="alert" className="border border-solid">
      <EmptyHeader>
        <EmptyMedia variant="icon"><TriangleAlert aria-hidden /></EmptyMedia>
        <EmptyTitle>Não foi possível carregar o histórico</EmptyTitle>
        <EmptyDescription>As fontes externas não responderam. Seus registros estão salvos e voltam assim que a conexão for restabelecida.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button type="button" onClick={() => void history.refetch()}><RefreshCw aria-hidden />Tentar de novo</Button></EmptyContent>
    </Empty>
  );
  else if (rows.length === 0) body = (
    <Empty className="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon"><History aria-hidden /></EmptyMedia>
        <EmptyTitle>Nenhum registro neste período</EmptyTitle>
        <EmptyDescription>
          Cada episódio marcado, sessão de jogo ou leitura e mudança de estado aparece aqui, do mais recente para o mais antigo.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button asChild><Link to="/entertainment/search"><Search aria-hidden />Buscar títulos</Link></Button></EmptyContent>
    </Empty>
  );
  else body = (
    <>
      <p className="text-sm tabular-nums text-muted-foreground">Editar a data ou excluir um registro recalcula o progresso do ciclo na hora.</p>
      <HistoryList rows={rows} today={today} />
      {history.hasNextPage && (
        <Button type="button" variant="outline" className="mx-auto mt-4" disabled={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()}>
          {history.isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}
        </Button>
      )}
    </>
  );

  return (
    <EntertainmentPage title="Histórico">
      <HeaderActions>
        <HeaderSearch label="Buscar no histórico" inputLabel="Buscar no histórico" placeholder="Buscar no histórico"
          value={search.draft} onChange={draft => setSearch({ ...search, draft })}
          open={search.open} onOpenChange={open => setSearch({ ...search, open })}
          onSubmit={() => update({ query: search.draft.trim() })} onClear={() => { if (state.query) update({ query: '' }); }} />
        <HeaderFilterPanel expanded count={activeHistoryFilterCount(state)} onClear={() => update({ period: DEFAULT_HISTORY_PERIOD, type: null })}
          description="Escolha o período e o tipo de mídia do histórico." sections={historySections(state, update)} />
      </HeaderActions>
      {body}
    </EntertainmentPage>
  );
}
