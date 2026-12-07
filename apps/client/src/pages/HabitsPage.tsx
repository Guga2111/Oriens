import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { subDays } from 'date-fns';
import { HelpCircle, Plus, Repeat } from 'lucide-react';
import { toast } from 'sonner';
import { HeaderActions } from '@/components/common/HeaderActions';
import { PageHeader } from '@/components/common/PageHeader';
import { SegmentedControl, type SegmentedOption } from '@/components/common/SegmentedControl';
import { GuidedTour, type TourStep } from '@/components/habits/GuidedTour';
import { HabitCard } from '@/components/habits/HabitCard';
import { HabitEditorDialog, HabitPauseDialog } from '@/components/habits/HabitEditorDialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { useProductToday } from '@/hooks/useProductToday';
import { useHabitStatistics, useHabitWrites } from '@/hooks/useStatistics';
import { apiError } from '@/lib/api-error';
import { filterHabitsByStatus, habitStatus, type HabitFilterTab } from '@/lib/habits';
import { productDate } from '@/lib/product-time';
import { dateKey } from '@/lib/statistics';
import { isWorkVersionConflict } from '@/lib/work-form';
import type { Habit, HabitCommand } from '@/types/statistics';

const TOUR_STORAGE_KEY = 'oriens.habits.tour.v1';

const FILTER_OPTIONS: readonly SegmentedOption<HabitFilterTab>[] = [
  { value: 'active', label: 'Ativos' },
  { value: 'paused', label: 'Pausados' },
  { value: 'archived', label: 'Arquivados' },
];

const HABITS_TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'strip',
    target: 'habit-strip',
    title: 'Registro retroativo em 14 dias',
    description:
      'Clique em qualquer célula disponível na faixa de 14 dias para registrar ou corrigir uma execução. Consistência e sequência são recalculadas imediatamente.',
  },
  {
    id: 'streak',
    target: 'habit-streak',
    title: 'Consistência e sequência',
    description:
      'Acompanhe a taxa das últimas 4 semanas junto da sequência atual e da maior sequência histórica — em dias para hábitos fixos ou em semanas para metas semanais.',
  },
  {
    id: 'purpose',
    target: 'habits-purpose-group',
    title: 'Agrupamento por propósito',
    description:
      'Os hábitos ficam organizados por propósito em uma grade de duas colunas, prontos para separar hábitos independentes dos ligados às suas metas.',
  },
  {
    id: 'filters',
    target: 'habits-filter',
    title: 'Filtros, pausa e retomada',
    description:
      'Use os filtros no cabeçalho para alternar entre Ativos, Pausados e Arquivados. Ao pausar, o histórico fica preservado e você pode retomar quando quiser.',
  },
];

function readTourDismissed(): boolean {
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) === 'seen';
  } catch {
    return true;
  }
}

function saveTourDismissed() {
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, 'seen');
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

function writeErrorMessage(error: unknown): string {
  if (isWorkVersionConflict(error) || apiError(error).code === 'VERSION_CONFLICT') {
    return 'O hábito mudou em outra sessão. Recarregue a lista antes de tentar novamente.';
  }
  return apiError(error).message ?? 'Não foi possível salvar a alteração. Tente novamente.';
}

function HabitsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-label="Carregando hábitos" role="status">
      {[0, 1, 2, 3].map(item => (
        <div key={item} className="space-y-4 rounded-lg border bg-card p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-2">
              <Skeleton className="h-5 w-44" />
              <div className="flex gap-1.5">
                <Skeleton className="h-6 w-28" />
                <Skeleton className="h-6 w-16" />
              </div>
            </div>
            <Skeleton className="h-7 w-20" />
          </div>
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ))}
    </div>
  );
}

function HabitsEmptyState({
  filter,
  totalCount,
  onCreate,
  onShowActive,
}: {
  filter: HabitFilterTab;
  totalCount: number;
  onCreate: () => void;
  onShowActive: () => void;
}) {
  if (totalCount === 0 || filter === 'active') {
    return (
      <Empty className="border bg-card">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Repeat aria-hidden />
          </EmptyMedia>
          <EmptyTitle>Crie um hábito</EmptyTitle>
          <EmptyDescription>
            Escolha dias fixos ou vezes por semana, acompanhe sua consistência e registre execuções sem perder o histórico.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button type="button" onClick={onCreate}>
            <Plus aria-hidden />
            Novo hábito
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const label = filter === 'paused' ? 'Nenhum hábito pausado' : 'Nenhum hábito arquivado';
  const description =
    filter === 'paused'
      ? 'Quando você pausar um hábito, ele aparecerá aqui com opção de retomar a qualquer momento.'
      : 'Hábitos arquivados preservam todo o histórico e ficam disponíveis aqui para consulta.';

  return (
    <Empty className="border bg-card">
      <EmptyHeader>
        <EmptyTitle>{label}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button type="button" variant="outline" onClick={onShowActive}>
          Ver hábitos ativos
        </Button>
      </EmptyContent>
    </Empty>
  );
}

export function HabitsPage() {
  const today = useProductToday();
  const [searchParams] = useSearchParams();
  const focusedHabitId = Number(searchParams.get('habit')) || null;

  const [filter, setFilter] = useState<HabitFilterTab>('active');
  const [editing, setEditing] = useState<Habit | 'new' | null>(null);
  const [pausing, setPausing] = useState<Habit | null>(null);
  const [archiving, setArchiving] = useState<Habit | null>(null);
  const [tourOpen, setTourOpen] = useState(() => !readTourDismissed());
  const [writeError, setWriteError] = useState<unknown>(null);

  const period = useMemo(
    () => ({ startDate: dateKey(subDays(productDate(today), 27)), endDate: today }),
    [today],
  );
  const habitsQuery = useHabitStatistics(period);
  const write = useHabitWrites();

  const allHabits = useMemo(() => habitsQuery.data?.habits ?? [], [habitsQuery.data?.habits]);
  const visibleHabits = useMemo(
    () => filterHabitsByStatus(allHabits, filter, today),
    [allHabits, filter, today],
  );
  const linkedHabits = useMemo(
    () => visibleHabits.filter(habit => Boolean(habit.goal)),
    [visibleHabits],
  );
  const independentHabits = useMemo(
    () => visibleHabits.filter(habit => !habit.goal),
    [visibleHabits],
  );

  // Align tab and focus when arriving from Today ("Abrir hábito").
  useEffect(() => {
    if (!focusedHabitId || allHabits.length === 0) return;
    const match = allHabits.find(item => item.id === focusedHabitId);
    if (!match) return;
    const status = habitStatus(match, today);
    if (status !== filter) {
      setFilter(status);
      return;
    }
    const card = document.getElementById(`habit-card-${focusedHabitId}`);
    card?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    card?.focus({ preventScroll: true });
  }, [focusedHabitId, allHabits, filter, today]);

  const handleCloseTour = () => {
    saveTourDismissed();
    setTourOpen(false);
  };

  const executeWrite = async (command: HabitCommand, successMessage: string) => {
    setWriteError(null);
    try {
      const result = await write.mutateAsync(command);
      if (result.refreshFailed) {
        toast.warning('Alteração salva. Recarregue os dados para conferir o resultado.');
      } else {
        toast.success(successMessage);
      }
      return result;
    } catch (caught) {
      setWriteError(caught);
      throw caught;
    }
  };

  const handleToggleDay = (habit: Habit, date: string, completed: boolean) => {
    void executeWrite(
      { action: 'execution', habit, date, completed },
      completed ? 'Execução registrada' : 'Execução removida',
    ).catch(() => {});
  };

  const handleResume = (habit: Habit, startDate: string) => {
    void executeWrite(
      { action: 'resumePause', habit, startDate },
      `Hábito "${habit.name}" retomado`,
    ).catch(() => {});
  };

  const handleSaveEditor = (command: HabitCommand) =>
    executeWrite(command, command.action === 'create' ? 'Hábito criado' : 'Hábito atualizado');

  const handleSavePause = (command: HabitCommand) =>
    executeWrite(command, 'Pausa salva');

  const handleConfirmArchive = async () => {
    if (!archiving) return;
    try {
      await executeWrite({ action: 'archive', habit: archiving }, 'Hábito arquivado');
      setArchiving(null);
    } catch {
      // Error surfaced via writeError alert.
    }
  };

  return (
    <div className="flex min-w-0 w-full flex-col gap-5">
      <PageHeader
        title="Hábitos"
        description="Consistência das últimas 4 semanas, sequência histórica e registro retroativo de 14 dias."
        isLoading={habitsQuery.isFetching}
      />

      <HeaderActions>
        <div data-tour="habits-filter" className="inline-flex">
          <SegmentedControl<HabitFilterTab>
            options={FILTER_OPTIONS}
            value={filter}
            onChange={setFilter}
            label="Filtrar hábitos por status"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-7"
          aria-label="Abrir tour guiado"
          onClick={() => setTourOpen(true)}
        >
          <HelpCircle aria-hidden className="size-4" />
        </Button>
        <Button type="button" size="sm" onClick={() => setEditing('new')}>
          <Plus aria-hidden />
          Novo hábito
        </Button>
      </HeaderActions>

      {writeError !== null && (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{writeErrorMessage(writeError)}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setWriteError(null);
                void habitsQuery.refetch();
              }}
            >
              Recarregar
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {habitsQuery.isPending ? (
        <HabitsSkeleton />
      ) : habitsQuery.isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>Não foi possível carregar os hábitos. Tente novamente.</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void habitsQuery.refetch()}>
              Tentar novamente
            </Button>
          </AlertDescription>
        </Alert>
      ) : visibleHabits.length === 0 ? (
        <HabitsEmptyState
          filter={filter}
          totalCount={allHabits.length}
          onCreate={() => setEditing('new')}
          onShowActive={() => setFilter('active')}
        />
      ) : (
        <div data-tour="habits-purpose-group" className="space-y-6">
          {linkedHabits.length > 0 && (
            <section aria-labelledby="habits-linked-heading" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 id="habits-linked-heading" className="text-sm font-medium text-foreground">
                    Ligados a metas
                  </h2>
                  <Badge variant="secondary" className="h-5 rounded-md px-1.5 text-xs tabular-nums">
                    {linkedHabits.length}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Clique nos últimos 14 dias para registrar ou corrigir execuções
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {linkedHabits.map((habit, index) => (
                  <HabitCard
                    key={habit.id}
                    habit={habit}
                    today={today}
                    highlighted={focusedHabitId === habit.id}
                    tourAnchor={index === 0}
                    pending={write.isPending}
                    onToggleDay={handleToggleDay}
                    onEdit={setEditing}
                    onPause={setPausing}
                    onResume={handleResume}
                    onArchive={setArchiving}
                  />
                ))}
              </div>
            </section>
          )}

          {independentHabits.length > 0 && (
            <section aria-labelledby="habits-independent-heading" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 id="habits-independent-heading" className="text-sm font-medium text-foreground">
                    Hábitos independentes
                  </h2>
                  <Badge variant="secondary" className="h-5 rounded-md px-1.5 text-xs tabular-nums">
                    {independentHabits.length}
                  </Badge>
                </div>
                {linkedHabits.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Clique nos últimos 14 dias para registrar ou corrigir execuções
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {independentHabits.map((habit, index) => (
                  <HabitCard
                    key={habit.id}
                    habit={habit}
                    today={today}
                    highlighted={focusedHabitId === habit.id}
                    tourAnchor={linkedHabits.length === 0 && index === 0}
                    pending={write.isPending}
                    onToggleDay={handleToggleDay}
                    onEdit={setEditing}
                    onPause={setPausing}
                    onResume={handleResume}
                    onArchive={setArchiving}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {editing && (
        <HabitEditorDialog
          habit={editing}
          today={today}
          pending={write.isPending}
          onClose={() => setEditing(null)}
          onSave={handleSaveEditor}
          onRequestPause={setPausing}
          onRequestResume={handleResume}
          onRequestArchive={setArchiving}
        />
      )}

      {pausing && (
        <HabitPauseDialog
          habit={pausing}
          today={today}
          pending={write.isPending}
          onClose={() => setPausing(null)}
          onSave={handleSavePause}
        />
      )}

      <AlertDialog open={!!archiving} onOpenChange={next => { if (!next && !write.isPending) setArchiving(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Arquivar {archiving?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              As execuções e a programação de hoje serão preservadas. Não haverá novas ocorrências a partir de amanhã.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={write.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={write.isPending}
              onClick={event => {
                event.preventDefault();
                void handleConfirmArchive();
              }}
            >
              Arquivar hábito
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <GuidedTour open={tourOpen} steps={HABITS_TOUR_STEPS} onClose={handleCloseTour} />
    </div>
  );
}

export default HabitsPage;
