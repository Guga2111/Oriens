import { ClipboardList, Plus } from 'lucide-react';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useRoutineTemplates } from '@/hooks/useRoutines';
import { ROUTINE_MODES, plural, shortName, weekdayNames } from '@/lib/workout';
import type { RoutineTemplate } from '@/types/health';

/** Ready routines to start from. Each opens in the editor, and nothing is created before it is saved. */
export function RoutineTemplates({ onPick }: { onPick: (template: RoutineTemplate) => void }) {
  const templates = useRoutineTemplates(true);
  if (templates.isError) return <WorkFeedback error message="Não foi possível carregar os modelos." retry={() => void templates.refetch()} retryLabel="Tentar de novo" />;
  if (templates.isPending) return <div role="status" aria-label="Carregando modelos" className="grid gap-3 md:grid-cols-3">{[0, 1, 2].map(row => <Skeleton key={row} className="h-28 w-full" />)}</div>;
  return (
    <ul aria-label="Modelos de ficha" className="grid gap-3 md:grid-cols-3">
      {templates.data.map(template => {
        const days = weekdayNames(template.workouts.flatMap(({ weekdays }) => weekdays));
        return (
          <li key={template.key} className="min-w-0">
            <SurfaceButton onClick={() => onPick(template)} className="flex h-full w-full flex-col gap-1 rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/40">
              <span className="block break-words text-sm font-medium text-foreground">{template.name}</span>
              <span className="block text-xs text-muted-foreground">
                {ROUTINE_MODES[template.mode]} · {plural(template.workouts.length, 'treino', 'treinos')}{days.length > 0 && ` · ${days.join(', ')}`}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">{template.workouts.map(({ name }) => shortName(name)).join(' · ')}</span>
            </SurfaceButton>
          </li>
        );
      })}
    </ul>
  );
}

/** The tab before the first routine: a template to start from, or a blank one. */
export function FirstRoutine({ onPick, onBlank }: { onPick: (template: RoutineTemplate) => void; onBlank: () => void }) {
  return (
    <section data-tour="health-workouts" aria-label="Primeira ficha" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground"><ClipboardList className="size-5" aria-hidden /></span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight">Monte sua primeira ficha</h2>
            <p className="text-sm text-muted-foreground">Comece de um modelo e ajuste, ou monte do zero.</p>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" className="max-md:h-11" onClick={onBlank}><Plus aria-hidden />Montar do zero</Button>
      </div>
      <RoutineTemplates onPick={onPick} />
    </section>
  );
}
