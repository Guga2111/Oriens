import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar,
  LayoutGrid,
  AlertCircle,
} from "lucide-react";
import { TodayHeaderActions } from "@/components/dashboard/TodayHeaderActions";
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { CreateTaskDialog } from "@/components/dashboard/CreateTaskDialog";
import { useMemo, useRef, useState } from "react";
import { useTaskDay, useTaskWeek } from "@/hooks/useWork";
import { useTodayHabits } from "@/hooks/useHabitOccurrences";
import {
  format,
  subDays,
  addDays,
  startOfWeek,
  endOfWeek,
  isSameDay,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Skeleton } from "@/components/ui/skeleton";
import { EditTaskDialog } from "@/components/dashboard/EditTaskDialog";
import { WeekView } from "@/components/dashboard/WeekView";
import { TaskSection } from "@/components/dashboard/TaskSection";
import { OptionalHabitsSection, TodayHabitRows, TodayHabitsAlert } from "@/components/dashboard/TodayHabits";
import { DayLine } from "@/components/dashboard/DayLine";
import { PageHeader } from "@/components/common/PageHeader";
import { TaskPeek } from "@/components/tasks/TaskPeek";
import { describeDay, describeWeek, groupTasksByPeriod } from "@/lib/tasks";
import { useSearchParams } from 'react-router';
import { validCalendarDate } from '@/lib/work-form';
import { productDate } from '@/lib/product-time';
import { useProductToday } from '@/hooks/useProductToday';
import { compareTaskPriority } from '@/lib/tasks';
import type { Task } from "@/types/task";

// eslint-disable-next-line complexity -- existing score 39; owner: client maintainers.
export function DashboardPage() {
  const today = useProductToday();
  const [taskSearch, setTaskSearch] = useState('');
  const [search, setSearch] = useSearchParams();
  const rawDate = search.get('date');
  const selectedDate = rawDate && validCalendarDate(rawDate) ? productDate(rawDate) : null;
  const currentDate = selectedDate ?? productDate(today);
  const contentRef = useRef<HTMLDivElement>(null);
  const setSelectedDate = (date: Date | null) => setSearch(previous => { if (date) previous.set('date', format(date, 'yyyy-MM-dd')); else previous.delete('date'); return previous; });
  const setCurrentDate = (date: Date) => { setSelectedDate(date); };
  const viewMode = search.get('view') === 'week' ? 'week' : 'day';
  const setViewMode = (view: 'day' | 'week') => setSearch(previous => { previous.set('view', view); return previous; });

  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [createTaskDefaults, setCreateTaskDefaults] = useState<{
    date: Date;
    startTime?: string;
  }>({ date: productDate(today) });
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  // The open task lives in the URL (?task=ID) so the panel survives reloads and can be shared.
  const taskParam = Number(search.get('task'));
  const openTaskId = Number.isSafeInteger(taskParam) && taskParam > 0 ? taskParam : 0;
  const openTask = (task: Task) => setSearch(previous => { previous.set('task', String(task.id)); return previous; });
  const closeTask = () => setSearch(previous => { previous.delete('task'); return previous; }, { replace: true });

  const weekStart = startOfWeek(currentDate, { locale: ptBR });
  const weekEnd = endOfWeek(currentDate, { locale: ptBR });
  const day = useTaskDay(format(currentDate, "yyyy-MM-dd"), viewMode === "day");
  const week = useTaskWeek(
    format(weekStart, "yyyy-MM-dd"),
    format(weekEnd, "yyyy-MM-dd"),
    viewMode === "week"
  );
  const query = viewMode === "day" ? day : week;
  const tasks = useMemo(() => viewMode === "day"
    ? [...(day.data?.planned ?? []), ...(day.data?.completed ?? [])]
    : week.data?.tasks ?? [], [viewMode, day.data, week.data]);
  const isInitialLoading = query.isPending;
  const isRefreshing = query.isFetching && !query.isPending;
  const error = query.isError ? "Não foi possível carregar suas tarefas." : null;
  const fetchTasks = () => { void query.refetch(); };
  const afterWrite = () => {
    // Writes already own refetching. Restore a stable focus target if the row left its list.
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) contentRef.current?.focus();
    });
  };

  const openCreateTask = (date: Date = currentDate, startTime?: string) => {
    setCreateTaskDefaults({ date, startTime });
    setIsCreateTaskOpen(true);
  };

  const searchTerm = taskSearch.trim().toLocaleLowerCase('pt-BR');
  const habits = useTodayHabits(format(currentDate, "yyyy-MM-dd"), viewMode === "day", searchTerm);
  const matchesSearch = (task: Task) => !searchTerm || [task.title, task.description].some(value => value?.toLocaleLowerCase('pt-BR').includes(searchTerm));
  const visibleTasks = tasks.filter(matchesSearch);
  const previousPlans = (day.data?.previousPlans ?? []).filter(matchesSearch);
  const deadlineAttention = (day.data?.deadlineAttention ?? []).filter(matchesSearch);
  const periods = groupTasksByPeriod(visibleTasks, habits.scheduled);
  const openTaskPlaceholder = useMemo(() => openTaskId
    ? [...tasks, ...(day.data?.previousPlans ?? []), ...(day.data?.deadlineAttention ?? [])].find(task => task.id === openTaskId)
    : undefined, [openTaskId, tasks, day.data]);

  const isToday = isSameDay(currentDate, productDate(today));
  const hasSearchResults = visibleTasks.length > 0 || habits.scheduled.length > 0 || habits.optional.length > 0 || (viewMode === 'day' && isToday && (previousPlans.length > 0 || deadlineAttention.length > 0));
  const noSearchResults = !!searchTerm && !isInitialLoading && !error && !hasSearchResults;
  const longDate = format(currentDate, "EEEE, d 'de' MMMM", { locale: ptBR });
  const longDateCapitalized =
    longDate.charAt(0).toUpperCase() + longDate.slice(1);
  const title = isToday ? "Hoje" : longDateCapitalized;
  const meta =
    viewMode === "week"
      ? `Semana de ${format(weekStart, "d 'de' MMMM", { locale: ptBR })} a ${format(
          weekEnd,
          "d 'de' MMMM 'de' yyyy",
          { locale: ptBR }
        )}`
      : isToday
        ? longDateCapitalized
        : undefined;

  const description = isInitialLoading
    ? undefined
    : viewMode === "day"
      ? describeDay(tasks, habits.occurrences)
      : describeWeek(tasks);

  return (
    <>
      <TodayHeaderActions search={taskSearch} onSearchChange={setTaskSearch} />
      <div className="planning-screen min-w-0 w-full">
        <div className="min-w-0 w-full">
          <PageHeader
            title={title}
            description={description}
            meta={meta}
            isLoading={isRefreshing}
            actions={
              <>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={
                      viewMode === "day" ? "Dia anterior" : "Semana anterior"
                    }
                    onClick={() =>
                      setCurrentDate(
                        subDays(currentDate, viewMode === "day" ? 1 : 7)
                      )
                    }
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={
                      viewMode === "day" ? "Próximo dia" : "Próxima semana"
                    }
                    onClick={() =>
                      setCurrentDate(
                        addDays(currentDate, viewMode === "day" ? 1 : 7)
                      )
                    }
                  >
                    <ChevronRight className="h-5 w-5" />
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => { setSelectedDate(null); }}
                  >
                    Hoje
                  </Button>
                </div>

                <ToggleGroup
                  type="single"
                  value={viewMode}
                  onValueChange={(value: "day" | "week") =>
                    value && setViewMode(value)
                  }
                >
                  <ToggleGroupItem value="day" aria-label="Ver dia">
                    <Calendar className="h-4 w-4" />
                    <span className="ml-1">Dia</span>
                  </ToggleGroupItem>
                  <ToggleGroupItem value="week" aria-label="Ver semana">
                    <LayoutGrid className="h-4 w-4" />
                    <span className="ml-1">Semana</span>
                  </ToggleGroupItem>
                </ToggleGroup>

                <Button
                  className="text-primary-foreground bg-primary hover:opacity-80 transition-opacity"
                  onClick={() => openCreateTask()}
                >
                  <Plus className="mr-2 h-4 w-4" /> Nova Tarefa
                </Button>
              </>
            }
          />

          {viewMode === "day" && !isInitialLoading && (
            <DayLine tasks={visibleTasks} habits={habits.scheduled} date={currentDate} />
          )}

          {error && (
            <Alert variant="destructive" className="mt-6">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Erro ao carregar tarefas</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center gap-3">
                <span>{error}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void fetchTasks()}
                >
                  Tentar novamente
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {noSearchResults && (
            <Empty role="status">
              <EmptyHeader>
                <EmptyTitle>Nenhuma tarefa encontrada</EmptyTitle>
                <EmptyDescription>Tente outro termo ou limpe a busca.</EmptyDescription>
              </EmptyHeader>
              <Button variant="outline" onClick={() => setTaskSearch('')}>Limpar busca</Button>
            </Empty>
          )}
          {!noSearchResults && (viewMode === "day" ? (
            <div
              ref={contentRef} tabIndex={-1} aria-label="Planejamento do dia"
              className="mt-6 flex flex-col gap-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-busy={isRefreshing}
              aria-live="polite"
            >
              <h2 className="text-lg font-medium">{isToday ? 'Planejado para hoje' : 'Planejado para este dia'}</h2>
              <TodayHabitsAlert isError={habits.isError} onRetry={habits.refetch} />
              {periods.map((period) => (
                <TaskSection
                  key={period.id}
                  title={period.title}
                  timeRange={period.range}
                  emptyLabel={period.emptyLabel}
                  tasks={period.tasks}
                  onUpdateTasks={afterWrite}
                  onEditTask={setEditingTask}
                  onOpenTask={openTask}
                  onAddTask={() => openCreateTask(currentDate)}
                  isLoading={isInitialLoading}
                  leadingItems={<TodayHabitRows occurrences={period.habits} onAfterToggle={afterWrite} onRefresh={habits.refetch} />}
                  extraCount={period.habits.length}
                />
              ))}
              <TaskSection
                title="Sem horário"
                emptyLabel="Nenhuma tarefa sem horário."
                tasks={visibleTasks.filter(t => !t.startTime).sort(compareTaskPriority)}
                onUpdateTasks={afterWrite}
                onEditTask={setEditingTask}
                onOpenTask={openTask}
                onAddTask={() => openCreateTask()}
                isLoading={isInitialLoading}
                leadingItems={<TodayHabitRows occurrences={habits.unscheduled} onAfterToggle={afterWrite} onRefresh={habits.refetch} />}
                extraCount={habits.unscheduled.length}
                leadingSkeleton={habits.isPending}
              />
              <OptionalHabitsSection occurrences={habits.optional} onAfterToggle={afterWrite} onRefresh={habits.refetch} />
              {isToday && <>
                <TaskSection title="Pendentes de dias anteriores" timeRange="Planejamento anterior preservado até você reagendar." emptyLabel="Nenhuma pendência de dias anteriores." tasks={previousPlans} onUpdateTasks={afterWrite} onEditTask={setEditingTask} onOpenTask={openTask} isLoading={isInitialLoading} />
                <TaskSection title="Prazos que precisam de atenção" timeRange="Prazo final hoje ou ultrapassado; o planejamento não muda." emptyLabel="Nenhum prazo precisando de atenção." tasks={deadlineAttention} onUpdateTasks={afterWrite} onEditTask={setEditingTask} onOpenTask={openTask} isLoading={isInitialLoading} />
              </>}
            </div>
          ) : (
            <div ref={contentRef} tabIndex={-1} className="mt-6 flex flex-col gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Planejamento da semana" aria-busy={isRefreshing}>
              <Button variant="link" onClick={() => { setSearch({}); }}>Revisar pendências em Hoje</Button>
              {isInitialLoading ? (
                <div className="grid grid-cols-7 gap-4">
                  {Array.from({ length: 7 }).map((_, index) => (
                    <Skeleton key={index} className="h-40 w-full" />
                  ))}
                </div>
              ) : (
                <WeekView
                  tasks={visibleTasks}
                  currentDate={currentDate}
                  onUpdateTasks={afterWrite}
                  onEditTask={setEditingTask}
                  onSelectDay={(date) => {
                    setSearch({ date: format(date, 'yyyy-MM-dd'), view: 'day' });
                  }}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <CreateTaskDialog
        open={isCreateTaskOpen}
        onOpenChange={setIsCreateTaskOpen}
        onTaskCreated={afterWrite}
        defaultDate={createTaskDefaults.date}
        defaultStartTime={createTaskDefaults.startTime}
      />
      {openTaskId > 0 && (
        <TaskPeek key={openTaskId} taskId={openTaskId} placeholder={openTaskPlaceholder} onClose={closeTask} onEdit={setEditingTask} />
      )}
      {editingTask && (
        <EditTaskDialog
          task={editingTask}
          open={!!editingTask}
          onOpenChange={() => setEditingTask(null)}
          onTaskUpdated={afterWrite}
        />
      )}
    </>
  );
}
