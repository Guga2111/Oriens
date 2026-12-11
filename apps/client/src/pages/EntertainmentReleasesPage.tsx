import { Link, useSearchParams } from 'react-router';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Layers2, List, RefreshCw, Search, TriangleAlert } from 'lucide-react';
import { HeaderActions } from '@/components/common/HeaderActions';
import { SegmentedControl, type SegmentedOption } from '@/components/common/SegmentedControl';
import { EntertainmentPage } from '@/components/entertainment/EntertainmentPage';
import { MEDIA_TYPE_ICON } from '@/components/entertainment/mediaTypeIcons';
import { ReleaseAgenda } from '@/components/entertainment/releases/ReleaseAgenda';
import { ReleaseMonthGrid } from '@/components/entertainment/releases/ReleaseMonthGrid';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { useReleaseCalendar } from '@/hooks/useEntertainment';
import { useProductToday } from '@/hooks/useProductToday';
import { MEDIA_TYPE_LABEL, MEDIA_TYPES } from '@/lib/entertainment';
import { adjacentMonth, releaseMonthTitle, releaseState, releasesByDay, type ReleaseFormat } from '@/lib/entertainment-releases';
import type { MediaType, ReleaseSource } from '@/types/entertainment';

const ORIGINS: SegmentedOption<ReleaseSource>[] = [
  { value: 'POPULAR', label: 'Em alta' }, { value: 'MY_LIST', label: 'Minha lista' },
];
const FORMATS: SegmentedOption<ReleaseFormat>[] = [
  { value: 'calendar', label: 'Calendário', icon: CalendarDays }, { value: 'agenda', label: 'Agenda', icon: List },
];

function ReleaseTypeFilter({ type, source, onChange }: { type: MediaType | null; source: ReleaseSource; onChange: (type: string) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" aria-label={`Tipo: ${type ? MEDIA_TYPE_LABEL[type].plural : 'Todos os tipos'}`}>
          <Layers2 aria-hidden />{type ? MEDIA_TYPE_LABEL[type].plural : 'Todos os tipos'}<ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Tipo</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={type ?? ''} onValueChange={onChange}>
          <DropdownMenuRadioItem value="">Todos os tipos</DropdownMenuRadioItem>
          {MEDIA_TYPES.filter(value => source === 'MY_LIST' || value !== 'BOOK').map(value => {
            const Icon = MEDIA_TYPE_ICON[value];
            return <DropdownMenuRadioItem key={value} value={value} className="gap-2">
              <Icon aria-hidden className="size-4" />{MEDIA_TYPE_LABEL[value].plural}
            </DropdownMenuRadioItem>;
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function EntertainmentReleasesPage() {
  const [params, setParams] = useSearchParams();
  const today = useProductToday();
  const { month, source, type, view } = releaseState(params, today);
  const query = useReleaseCalendar(month, source, type);
  const previous = adjacentMonth(month, -1);
  const next = adjacentMonth(month, 1);
  const current = today.slice(0, 7);
  const data = query.data;
  const events = data?.events ?? [];
  const days = releasesByDay(events);
  const update = (key: string, value: string | null) => {
    const nextParams = new URLSearchParams(params);
    if (value) nextParams.set(key, value); else nextParams.delete(key);
    setParams(nextParams);
  };
  const retry = () => void query.refetch();

  return (
    <EntertainmentPage title="Lançamentos">
      <HeaderActions>
        <div className="flex items-center gap-2 max-md:gap-1">
          <SegmentedControl label="Origem" options={ORIGINS} value={source}
            onChange={value => update('origem', value === 'MY_LIST' ? 'minha-lista' : null)} />
          <SegmentedControl label="Formato" options={FORMATS} value={view}
            onChange={value => update('formato', value === 'agenda' ? value : null)} />
        </div>
      </HeaderActions>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="icon" aria-label="Mês anterior" disabled={!previous} onClick={() => update('mes', previous)}>
            <ChevronLeft aria-hidden />
          </Button>
          <h2 aria-live="polite" className="min-w-40 text-center text-base font-semibold">{releaseMonthTitle(month)}</h2>
          <Button type="button" variant="ghost" size="icon" aria-label="Próximo mês" disabled={!next} onClick={() => update('mes', next)}>
            <ChevronRight aria-hidden />
          </Button>
          {month !== current && <Button type="button" variant="ghost" size="sm" onClick={() => update('mes', null)}>Hoje</Button>}
        </div>
        <ReleaseTypeFilter type={type} source={source} onChange={value => update('tipo', value)} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground max-md:leading-relaxed">
        {source === 'POPULAR' ? 'Populares do mês no TMDB e no IGDB. Livros não entram: o Google Books não informa lançamentos.'
          : 'Itens que você quer consumir ou está consumindo, com o próximo episódio das séries e animes em andamento.'}
      </p>
      <div className="mt-4 space-y-4">
        {query.isPending ? (
          <>
            <span role="status" className="sr-only">Carregando lançamentos…</span>
            <Skeleton aria-hidden className="h-[28rem] w-full rounded-lg" />
          </>
        ) : query.isError && !data ? (
          <Empty role="alert" className="border border-solid">
            <EmptyHeader>
              <EmptyMedia variant="icon"><TriangleAlert aria-hidden /></EmptyMedia>
              <EmptyTitle>Não foi possível carregar os lançamentos</EmptyTitle>
              <EmptyDescription>As fontes de lançamentos estão indisponíveis. Seus registros continuam salvos. Tente de novo em instantes.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent><Button type="button" disabled={query.isFetching} onClick={retry}><RefreshCw aria-hidden />Tentar de novo</Button></EmptyContent>
          </Empty>
        ) : (
          <>
            {!!(data?.failedTypes.length || query.isError) && (
              <Alert variant="destructive" className="bg-card">
                <TriangleAlert aria-hidden className="size-4" />
                <AlertTitle className="text-xs tracking-normal">{data?.failedTypes.length === 1
                  ? `${MEDIA_TYPE_LABEL[data.failedTypes[0]].plural} indisponíveis no momento`
                  : 'Alguns lançamentos estão indisponíveis'}</AlertTitle>
                <AlertDescription className="text-muted-foreground">
                  <p>Os lançamentos disponíveis aparecem abaixo. Tente de novo em instantes.</p>
                  <Button type="button" variant="outline" size="sm" className="mt-3 text-foreground" disabled={query.isFetching} onClick={retry}>
                    <RefreshCw aria-hidden />Tentar de novo
                  </Button>
                </AlertDescription>
              </Alert>
            )}
            {events.length ? (
              view === 'calendar' ? <ReleaseMonthGrid month={month} today={today} days={days} />
                : <ReleaseAgenda month={month} today={today} days={days} source={source} />
            ) : (
              <Empty className="border border-dashed">
                <EmptyHeader>
                  <EmptyMedia variant="icon"><CalendarDays aria-hidden /></EmptyMedia>
                  <EmptyTitle>{source === 'MY_LIST' ? 'Nenhum lançamento da sua lista neste mês' : 'Nenhum lançamento em alta neste mês'}</EmptyTitle>
                  <EmptyDescription>Adicione títulos que você quer acompanhar para ver as estreias e os próximos episódios aqui.</EmptyDescription>
                </EmptyHeader>
                <EmptyContent><Button asChild><Link to="/entertainment/search"><Search aria-hidden />Buscar títulos</Link></Button></EmptyContent>
              </Empty>
            )}
          </>
        )}
      </div>
    </EntertainmentPage>
  );
}
