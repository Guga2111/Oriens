import { ChevronRight, Plus } from 'lucide-react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { EmptyResult } from '@/components/health/EmptyResult';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { FoodCredits } from '@/components/health/diet/FoodCredits';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useMealPlans } from '@/hooks/useFoods';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { WEEKDAYS } from '@/lib/diet';
import { formatInt } from '@/lib/health';
import type { MealPlan } from '@/types/health';

const MAX_PLANS = 20;
const daysOf = ({ weekdays }: MealPlan) => WEEKDAYS.filter(({ day }) => weekdays.includes(day)).map(({ label }) => label).join(' · ') || 'Sem dia fixo';

/** Every plan, to open one or create another. */
export function MealPlansDialog({ open, onOpenChange, onOpenPlan }: { open: boolean; onOpenChange: (open: boolean) => void; onOpenPlan: (plan: MealPlan | null) => void }) {
  const { data: plans, isError, refetch } = useMealPlans(open);
  const returnFocus = useReturnFocus(open);
  const credits = [...new Map(plans?.flatMap(plan => plan.attributions).map(credit => [credit.source, credit])).values()];
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} title="Cardápios" description="As refeições que se repetem e os dias da semana em que valem." contentProps={{ onCloseAutoFocus: returnFocus }}>
      {!plans && !isError && <div role="status" aria-label="Carregando cardápios" className="flex flex-col gap-2">{[0, 1].map(row => <Skeleton key={row} className="h-14 w-full" />)}</div>}
      {isError && !plans && <WorkFeedback error message="Não foi possível carregar os cardápios." retry={() => void refetch()} retryLabel="Tentar de novo" />}
      {plans?.length === 0 && <EmptyResult title="Nenhum cardápio ainda" description="Monte as refeições que se repetem e, no dia, marque cada uma com um toque." />}
      {plans && (
        <>
          <ul aria-label="Cardápios" className="divide-y divide-border/60">
            {plans.map(plan => (
              <li key={plan.id}>
                <SurfaceButton onClick={() => onOpenPlan(plan)} className="flex min-h-14 w-full items-center gap-3 py-3 focus-visible:ring-inset">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium"><span className="sr-only">Editar </span>{plan.name}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{daysOf(plan)}</span>
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{plan.intake.nutrition ? `${formatInt(plan.intake.nutrition.kcal)} kcal` : 'Sem alimentos'}</span>
                  <ChevronRight className="shrink-0 text-muted-foreground" aria-hidden />
                </SurfaceButton>
              </li>
            ))}
          </ul>
          <Button type="button" variant="outline" size="sm" disabled={plans.length >= MAX_PLANS} onClick={() => onOpenPlan(null)} className="mt-2 w-full border-dashed bg-transparent max-md:min-h-11"><Plus aria-hidden />Novo cardápio</Button>
          {plans.length >= MAX_PLANS && <p role="status" className="mt-2 text-xs text-muted-foreground">Você já tem {MAX_PLANS} cardápios, o máximo.</p>}
          <FoodCredits credits={credits} className="mt-4" />
        </>
      )}
    </ResponsiveDialog>
  );
}
