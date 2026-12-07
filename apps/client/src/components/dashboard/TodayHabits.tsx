import { AlertCircle, ChevronDown } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { HabitOccurrenceRow } from '@/components/dashboard/HabitOccurrenceRow';
import type { HabitOccurrence } from '@/types/statistics';

export function TodayHabitsAlert({ isError, onRetry }: { isError: boolean; onRetry: () => void }) {
  if (!isError) return null;
  return (
    <Alert variant="destructive">
      <AlertCircle className="h-4 w-4" aria-hidden />
      <AlertTitle>Não foi possível carregar os hábitos</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-3">
        <span>Suas tarefas continuam disponíveis normalmente.</span>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          Tentar novamente
        </Button>
      </AlertDescription>
    </Alert>
  );
}

export function TodayHabitRows({
  occurrences,
  onAfterToggle,
  onRefresh,
}: {
  occurrences: HabitOccurrence[];
  onAfterToggle?: () => void;
  onRefresh?: () => void;
}) {
  if (occurrences.length === 0) return null;
  return (
    <>
      {occurrences.map(occurrence => (
        <HabitOccurrenceRow
          key={`${occurrence.habitId}-${occurrence.date}`}
          occurrence={occurrence}
          onAfterToggle={onAfterToggle}
          onRefresh={onRefresh}
        />
      ))}
    </>
  );
}

export function OptionalHabitsSection({
  occurrences,
  onAfterToggle,
  onRefresh,
}: {
  occurrences: HabitOccurrence[];
  onAfterToggle?: () => void;
  onRefresh?: () => void;
}) {
  if (occurrences.length === 0) return null;
  const headingId = 'optional-habits-today';

  return (
    <Collapsible defaultOpen={false} asChild>
      <section aria-labelledby={headingId} className="group/section">
        <div className="mb-2 flex items-baseline justify-between gap-3 border-b pb-2">
          <div>
            <h2 id={headingId} className="text-base font-medium">
              <CollapsibleTrigger asChild>
                <Button
                  variant="ghost"
                  className="h-auto justify-start gap-1 p-0 text-base font-medium hover:bg-transparent max-md:min-h-10"
                >
                  <ChevronDown
                    aria-hidden
                    className="text-muted-foreground transition-transform group-data-[state=closed]/section:-rotate-90 motion-reduce:transition-none"
                  />
                  Hábitos livres de hoje
                </Button>
              </CollapsibleTrigger>
            </h2>
            <p className="pl-5 text-xs text-muted-foreground">
              Meta semanal sem quota atribuída a este dia; registre se quiser adiantar.
            </p>
          </div>
          <p className="shrink-0 whitespace-nowrap text-sm font-medium tabular-nums text-muted-foreground">
            {occurrences.length} {occurrences.length === 1 ? 'hábito' : 'hábitos'}
          </p>
        </div>

        <CollapsibleContent>
          <ul role="list">
            {occurrences.map(occurrence => (
              <HabitOccurrenceRow
                key={`${occurrence.habitId}-${occurrence.date}`}
                occurrence={occurrence}
                onAfterToggle={onAfterToggle}
                onRefresh={onRefresh}
              />
            ))}
          </ul>
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
}
