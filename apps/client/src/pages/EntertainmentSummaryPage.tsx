import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ChevronRight, RefreshCw, Search, TriangleAlert } from 'lucide-react';
import { PopcornIcon } from '@phosphor-icons/react/dist/csr/Popcorn';
import { HeaderActions } from '@/components/common/HeaderActions';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { EntertainmentPage } from '@/components/entertainment/EntertainmentPage';
import { PickButton } from '@/components/entertainment/pick/PickDialog';
import { ContinueRow, ContinueRowSkeleton } from '@/components/entertainment/summary/ContinueRow';
import { RevisitedShelf } from '@/components/entertainment/summary/RevisitedShelf';
import {
  BacklogChart, CompletedChart, GenresChart, RatingsChart, SummaryCard, TypeChart,
} from '@/components/entertainment/summary/SummaryCharts';
import { ActivityList, UpcomingList } from '@/components/entertainment/summary/SummaryFeeds';
import { SummaryIndicators, SummaryIndicatorsSkeleton } from '@/components/entertainment/summary/SummaryIndicators';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { useLibrarySummary } from '@/hooks/useEntertainment';
import { useProductToday } from '@/hooks/useProductToday';
import {
  SUMMARY_PERIODS, capitalize, periodLabel, summaryPeriodFromParams, summaryPeriodToParams,
} from '@/lib/entertainment-summary';
import type { LibrarySummary } from '@/types/entertainment';

function Section({ id, title, extra, children }: { id: string; title: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="[&+&]:mt-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id={id} className="text-base font-semibold leading-6 tracking-[-0.01em]">{title}</h2>
        {extra}
      </div>
      {children}
    </section>
  );
}

/** A library with nothing in it yet: no entry and no record. */
const isBlank = (summary: LibrarySummary) =>
  summary.inProgress === 0 && summary.backlog === 0 && summary.activity.length === 0 && summary.completedByType.length === 0;

function SummaryBody({ summary, today }: { summary: LibrarySummary; today: string }) {
  if (isBlank(summary)) return (
    <Empty className="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon"><PopcornIcon aria-hidden weight="fill" /></EmptyMedia>
        <EmptyTitle>Seu Lazer ainda está vazio</EmptyTitle>
        <EmptyDescription>
          Busque um filme, série, anime, jogo ou livro e adicione à sua lista. O Resumo começa a contar a partir do primeiro registro.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button asChild><Link to="/entertainment/search"><Search aria-hidden />Buscar títulos</Link></Button></EmptyContent>
    </Empty>
  );
  const period = periodLabel(summary);
  return (
    <>
      <Section id="resumo-continue" title="Continue de onde parou" extra={(
        <Button asChild variant="ghost" size="sm"><Link to="/entertainment/library">Ver lista<ChevronRight aria-hidden /></Link></Button>
      )}>
        {summary.continueItems.length
          ? <ContinueRow items={summary.continueItems} today={today} />
          : <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
              Nada em andamento agora. Comece algo da sua lista e ele aparece aqui.
            </p>}
      </Section>
      <Section id="resumo-indicadores" title="Indicadores" extra={<span className="text-xs text-muted-foreground">{capitalize(period)}</span>}>
        <SummaryIndicators summary={summary} />
      </Section>
      <section aria-label="Gráficos" className="mt-8 grid grid-cols-1 gap-3 md:grid-cols-2">
        <SummaryCard title="Concluídas ao longo do tempo" note={period}><CompletedChart summary={summary} /></SummaryCard>
        <SummaryCard title="Evolução do backlog" note="itens planejados"><BacklogChart summary={summary} /></SummaryCard>
        <SummaryCard title="Por tipo de mídia" note="itens concluídos"><TypeChart summary={summary} /></SummaryCard>
        <SummaryCard title="Gêneros mais consumidos"><GenresChart summary={summary} /></SummaryCard>
        <SummaryCard title="Suas notas" note="de 1 a 10, por tipo"><RatingsChart summary={summary} /></SummaryCard>
        <SummaryCard title="Mais revisitadas"><RevisitedShelf summary={summary} /></SummaryCard>
        <SummaryCard title="Próximos lançamentos da sua lista" action={{ label: 'Ver calendário', to: '/entertainment/releases?origem=minha-lista' }}>
          <UpcomingList upcoming={summary.upcoming} today={today} />
        </SummaryCard>
        <SummaryCard title="Atividade recente"><ActivityList activity={summary.activity} today={today} /></SummaryCard>
      </section>
    </>
  );
}

/**
 * Resumo, the home of the Lazer: Continue de onde parou, the indicators of the month, the year or the whole history (kept
 * in the URL) and the charts, the backlog, genres and revisits included.
 */
export default function EntertainmentSummaryPage() {
  const [params, setParams] = useSearchParams();
  const period = summaryPeriodFromParams(params);
  const today = useProductToday();
  const summary = useLibrarySummary(period);

  let body;
  if (summary.isPending) body = (
    <>
      <span role="status" className="sr-only">Carregando o resumo…</span>
      <ContinueRowSkeleton />
      <div className="mt-8"><SummaryIndicatorsSkeleton /></div>
    </>
  );
  else if (summary.isError) body = (
    <Empty role="alert" className="border border-solid">
      <EmptyHeader>
        <EmptyMedia variant="icon"><TriangleAlert aria-hidden /></EmptyMedia>
        <EmptyTitle>Não foi possível carregar o resumo</EmptyTitle>
        <EmptyDescription>Seus registros estão salvos. Tente de novo em instantes.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button type="button" onClick={() => void summary.refetch()}><RefreshCw aria-hidden />Tentar de novo</Button></EmptyContent>
    </Empty>
  );
  else body = <SummaryBody summary={summary.data} today={today} />;

  return (
    <EntertainmentPage title="Resumo">
      <HeaderActions>
        <SegmentedControl label="Período" options={SUMMARY_PERIODS} value={period}
          onChange={next => setParams(summaryPeriodToParams(next), { replace: true })} />
        <PickButton />
      </HeaderActions>
      {body}
    </EntertainmentPage>
  );
}
