import { useRef, useState } from 'react';
import { Pencil, X } from 'lucide-react';
import { ListPagination } from '@/components/common/ListPagination';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { EmptyResult } from '@/components/health/EmptyResult';
import { DeleteDialog } from '@/components/health/diet/DeleteDialog';
import { EditWeightDialog } from '@/components/health/weigh/EditWeightDialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useWeightHistory } from '@/hooks/useEvolution';
import { useRefreshHealth } from '@/hooks/useHealth';
import { useOpened } from '@/hooks/useOpened';
import { dayIn, type EvolutionPeriod } from '@/lib/evolution';
import { formatKg, formatPace, formatTrend, formatTyped } from '@/lib/health';
import { healthService } from '@/services/healthService';
import type { HealthProfile, HealthWeight } from '@/types/health';

const PAGE_SIZE = 7;
const ROW_ACTION = 'size-9 text-muted-foreground max-md:size-11';

function goalText({ profile }: HealthProfile): string {
  if (!profile) return 'Sem metas definidas';
  if (profile.targetWeightKg === null) return 'Meta: manter o peso';
  const pace = profile.weeklyPaceKg === null ? '' : ` · ritmo ${profile.goal === 'GAIN' ? '+' : '−'}${formatPace(profile.weeklyPaceKg)} kg/sem`;
  return `Meta ${formatKg(profile.targetWeightKg)} kg${pace}`;
}

/** The weighings of the period, to correct or to delete, with the goal of the weight above them. Mount it again for each period. */
export function WeightHistory({ period, today, profile, goalsReady, onGoals }: { period: EvolutionPeriod; today: string; profile: HealthProfile; goalsReady: boolean; onGoals: () => void }) {
  const history = useWeightHistory(period, today);
  const refresh = useRefreshHealth();
  const goalsRef = useRef<HTMLButtonElement>(null);
  const [page, setPage] = useState(0);
  const editing = useOpened<{ weight: HealthWeight | null }>({ weight: null });
  const removing = useOpened<{ weight: HealthWeight | null }>({ weight: null });
  const weights = history.data?.weights ?? [];
  const totalPages = Math.ceil(weights.length / PAGE_SIZE);
  const shownPage = Math.min(page, Math.max(0, totalPages - 1));
  /** The weighing as it is now; the one that was opened when it is no longer there. */
  const current = (opened: HealthWeight) => weights.find(({ id }) => id === opened.id) ?? opened;
  const edited = editing.weight && current(editing.weight);
  const removed = removing.weight && current(removing.weight);

  const afterDelete = async () => {
    await refresh();
    // The button that opened the question left with its row.
    if (document.activeElement === document.body) goalsRef.current?.focus({ preventScroll: true });
  };

  return (
    <section aria-label="Histórico de peso e meta física" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">Histórico de peso</h2>
          <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">{goalText(profile)}</p>
        </div>
        <Button ref={goalsRef} type="button" size="sm" variant="ghost" className="shrink-0 max-md:min-h-11" disabled={!goalsReady} onClick={onGoals}>
          {profile.status === 'COMPLETE' ? 'Editar metas' : 'Definir metas'}
        </Button>
      </div>

      {history.isPending && <div role="status" aria-label="Carregando pesagens" className="flex flex-col gap-3">{[0, 1, 2].map(row => <Skeleton key={row} className="h-10 w-full" />)}</div>}
      {history.isError && (
        <WorkFeedback error message={history.data ? 'Não foi possível atualizar as pesagens. A lista pode estar desatualizada.' : 'Não foi possível carregar as pesagens.'}
          retry={() => void history.refetch()} retryLabel="Tentar de novo" />
      )}
      {history.data && weights.length === 0 && <EmptyResult title="Nenhuma pesagem neste período" description="Use “Pesar” para registrar a de hoje, ou escolha um período maior." />}
      {weights.length > 0 && (
        <ul className="divide-y divide-border/60">
          {weights.slice(shownPage * PAGE_SIZE, (shownPage + 1) * PAGE_SIZE).map(weight => {
            const day = dayIn(weight.weighedOn, today);
            return (
              <li key={weight.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-foreground">{day}{weight.weighedOn === today && ' (hoje)'}</div>
                  {weight.note && <div className="truncate text-xs text-muted-foreground" title={weight.note}>{weight.note}</div>}
                </div>
                <div className="flex shrink-0 items-center gap-1 text-xs tabular-nums">
                  <div className="mr-2 text-right">
                    <div className="font-semibold text-foreground"><span className="sr-only">Tendência </span>{formatTrend(weight.trendKg)} kg</div>
                    <div className="text-2xs text-muted-foreground">balança {formatTyped(weight.weightKg)} kg</div>
                  </div>
                  <Button type="button" variant="ghost" size="icon" className={ROW_ACTION} aria-label={`Corrigir pesagem de ${day}`} onClick={() => editing.show({ weight })}><Pencil aria-hidden /></Button>
                  <Button type="button" variant="ghost" size="icon" className={ROW_ACTION} aria-label={`Excluir pesagem de ${day}`} onClick={() => removing.show({ weight })}><X aria-hidden /></Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {totalPages > 1 && (
        <div className="border-t border-border/60 pt-2 max-md:[&_button]:size-11 [&_p]:text-xs">
          <ListPagination resources="pesagens" pagination={{ page: shownPage, size: PAGE_SIZE, totalPages, totalElements: weights.length }} onPageChange={setPage} />
        </div>
      )}

      {edited && (
        <EditWeightDialog key={editing.key} open={editing.open} onOpenChange={editing.onOpenChange} weight={edited}
          before={weights.find(({ weighedOn }) => weighedOn < edited.weighedOn)} fallbackFocus={goalsRef} />
      )}
      {removed && (
        <DeleteDialog open={removing.open} onOpenChange={removing.onOpenChange} title="Excluir pesagem?" name={dayIn(removed.weighedOn, today)} done="Pesagem excluída"
          description={<>A pesagem de <strong>{dayIn(removed.weighedOn, today)}</strong>, de {formatTyped(removed.weightKg)} kg, sai do histórico e a tendência dos dias seguintes é recalculada. Suas metas não mudam.</>}
          onDelete={() => healthService.removeWeight(removed.id, removed.version)} onReread={refresh} onDeleted={() => void afterDelete()} />
      )}
    </section>
  );
}
