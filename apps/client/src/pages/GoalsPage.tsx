import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { GanttChart, LayoutGrid, ListChecks, Plus, Target } from 'lucide-react';
import { HeaderActions } from '@/components/common/HeaderActions';
import { HeaderFilterButton } from '@/components/common/HeaderFilterButton';
import { HeaderSearch } from '@/components/common/HeaderSearch';
import { PageHeader } from '@/components/common/PageHeader';
import { ViewSwitcher, type ViewOption } from '@/components/common/ViewSwitcher';
import { GoalChecklist, GoalChecklistSkeleton } from '@/components/goals/GoalChecklist';
import { GoalDetailSheet } from '@/components/goals/GoalDetailSheet';
import { GoalSummary, GoalSummarySkeleton } from '@/components/goals/GoalSummary';
import { GoalTimeline, GoalTimelineSkeleton } from '@/components/goals/GoalTimeline';
import {
  DeleteGoalConfirmDialog,
  DeleteMilestoneConfirmDialog,
  GoalEditorDialog,
  MilestoneEditorDialog,
} from '@/components/goals/GoalEditor';
import { ObjectiveStatusIcon } from '@/components/projects/ObjectiveProperties';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { useGoalsSummary, useGoalsTree } from '@/hooks/useGoals';
import { useProductToday } from '@/hooks/useProductToday';
import { GOAL_STATUSES, goalViewFromParam } from '@/lib/goal-icons';
import type { ObjectiveStatus } from '@/lib/objectives';
import type { GoalTreeNode, GoalViewMode, MilestoneTreeNode } from '@/types/goals';

const VIEW_OPTIONS: readonly ViewOption<GoalViewMode>[] = [
  { value: 'summary', label: 'Resumo', icon: LayoutGrid },
  { value: 'checklist', label: 'Checklist', icon: ListChecks },
  { value: 'roadmap', label: 'Roadmap', icon: GanttChart },
];

const VIEW_DESCRIPTIONS: Record<GoalViewMode, string> = {
  summary: 'Acompanhe o progresso dos marcos, prazos e consistência dos hábitos ligados às suas metas.',
  checklist: 'Hierarquia de metas, marcos, tarefas e hábitos de apoio em um só lugar.',
  roadmap: 'Linha do tempo das suas metas e marcos por período.',
};

function GoalFilterMenu({
  goals,
  selectedGoalId,
  selectedStatuses,
  onSelectGoal,
  onToggleStatus,
  onClear,
}: {
  goals: GoalTreeNode[];
  selectedGoalId: number | null;
  selectedStatuses: ObjectiveStatus[];
  onSelectGoal: (goalId: number | null) => void;
  onToggleStatus: (status: ObjectiveStatus) => void;
  onClear: () => void;
}) {
  const activeCount = selectedStatuses.length + (selectedGoalId !== null ? 1 : 0);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <HeaderFilterButton count={activeCount} label="Filtrar metas" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel>Status</DropdownMenuLabel>
        {GOAL_STATUSES.map(status => (
          <DropdownMenuCheckboxItem
            key={status.value}
            checked={selectedStatuses.includes(status.value)}
            onCheckedChange={() => onToggleStatus(status.value)}
          >
            <ObjectiveStatusIcon status={status.value} />
            <span className="ml-2">{status.label}</span>
          </DropdownMenuCheckboxItem>
        ))}

        {goals.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Meta</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={selectedGoalId !== null ? String(selectedGoalId) : 'all'}
              onValueChange={value => onSelectGoal(value === 'all' ? null : Number(value))}
            >
              <DropdownMenuRadioItem value="all">Todas as metas</DropdownMenuRadioItem>
              {goals.map(goal => (
                <DropdownMenuRadioItem key={goal.id} value={String(goal.id)}>
                  <span className="truncate">{goal.title}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </>
        )}

        {activeCount > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onClear}>Limpar filtros</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function filterGoals(
  goals: GoalTreeNode[],
  goalId: number | null,
  statuses: ObjectiveStatus[],
  search: string,
): GoalTreeNode[] {
  const term = search.trim().toLocaleLowerCase('pt-BR');
  return goals.filter(goal => {
    if (goalId !== null && goal.id !== goalId) return false;
    if (statuses.length > 0 && !statuses.includes(goal.status)) return false;
    if (!term) return true;
    const haystacks = [
      goal.title,
      goal.category ?? '',
      goal.description ?? '',
      ...goal.habits.map(habit => habit.name),
      ...goal.milestones.flatMap(ms => [
        ms.title,
        ...ms.tasks.map(task => task.title),
        ...ms.habits.map(habit => habit.name),
      ]),
    ];
    return haystacks.some(text => text.toLocaleLowerCase('pt-BR').includes(term));
  });
}

function GoalsViewContent({
  view,
  today,
  isLoading,
  isError,
  allGoalsCount,
  visibleGoals,
  focusedGoal,
  summaryData,
  hasActiveFilters,
  onRetry,
  onCreateGoal,
  onClearFilters,
  onOpenGoalDetail,
  onAddMilestone,
  onEditGoal,
  onDeleteGoal,
  onEditMilestone,
  onDeleteMilestone,
}: {
  view: GoalViewMode;
  today: string;
  isLoading: boolean;
  isError: boolean;
  allGoalsCount: number;
  visibleGoals: GoalTreeNode[];
  focusedGoal: GoalTreeNode | null;
  summaryData: import('@/types/goals').GoalSummaryResponse | undefined;
  hasActiveFilters: boolean;
  onRetry: () => void;
  onCreateGoal: () => void;
  onClearFilters: () => void;
  onOpenGoalDetail: (goal: GoalTreeNode, milestoneId?: number | null) => void;
  onAddMilestone: (goal: GoalTreeNode) => void;
  onEditGoal: (goal: GoalTreeNode) => void;
  onDeleteGoal: (goal: GoalTreeNode) => void;
  onEditMilestone: (goal: GoalTreeNode, milestone: MilestoneTreeNode) => void;
  onDeleteMilestone: (goal: GoalTreeNode, milestone: MilestoneTreeNode) => void;
}) {
  if (isLoading) {
    if (view === 'checklist') return <GoalChecklistSkeleton />;
    if (view === 'summary') return <GoalSummarySkeleton />;
    return <GoalTimelineSkeleton />;
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <span>Não foi possível carregar as metas. Tente novamente.</span>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            Tentar novamente
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (allGoalsCount === 0) {
    return (
      <Empty className="border bg-card">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Target aria-hidden />
          </EmptyMedia>
          <EmptyTitle>Crie sua primeira meta</EmptyTitle>
          <EmptyDescription>
            Organize resultados de médio e longo prazo em marcos, conecte tarefas e acompanhe hábitos de apoio.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button type="button" onClick={onCreateGoal}>
            <Plus aria-hidden />
            Nova meta
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  if (visibleGoals.length === 0) {
    return (
      <Empty className="border bg-card">
        <EmptyHeader>
          <EmptyTitle>Nenhuma meta encontrada</EmptyTitle>
          <EmptyDescription>Ajuste a busca ou limpe os filtros ativos para visualizar suas metas.</EmptyDescription>
        </EmptyHeader>
        {hasActiveFilters && (
          <EmptyContent>
            <Button type="button" variant="outline" onClick={onClearFilters}>
              Limpar filtros
            </Button>
          </EmptyContent>
        )}
      </Empty>
    );
  }

  if (view === 'summary' && summaryData) {
    return (
      <GoalSummary
        goals={visibleGoals}
        focusedGoal={focusedGoal}
        summary={summaryData}
        today={today}
        onOpenGoalDetail={onOpenGoalDetail}
        onAddMilestone={onAddMilestone}
      />
    );
  }

  if (view === 'checklist') {
    return (
      <GoalChecklist
        goals={visibleGoals}
        today={today}
        onOpenGoalDetail={onOpenGoalDetail}
        onAddMilestone={onAddMilestone}
        onEditGoal={onEditGoal}
        onDeleteGoal={onDeleteGoal}
        onEditMilestone={onEditMilestone}
        onDeleteMilestone={onDeleteMilestone}
      />
    );
  }

  return (
    <GoalTimeline
      goals={visibleGoals}
      today={today}
      onOpenGoalDetail={onOpenGoalDetail}
    />
  );
}

function parseSelectedGoalId(raw: string | null): number | null {
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function findGoalById(goals: GoalTreeNode[], id: number | null): GoalTreeNode | null {
  if (id === null) return null;
  return goals.find(item => item.id === id) ?? null;
}

function useGoalsPageQueries(view: GoalViewMode, selectedGoalId: number | null) {
  const tree = useGoalsTree();
  const allGoals = useMemo(() => tree.data?.goals ?? [], [tree.data?.goals]);
  const matchedSelectedGoal = useMemo(
    () => findGoalById(allGoals, selectedGoalId),
    [allGoals, selectedGoalId],
  );
  const summaryEnabled =
    view === 'summary' && (selectedGoalId === null || !tree.isSuccess || matchedSelectedGoal !== null);
  const summary = useGoalsSummary({ goalId: selectedGoalId }, summaryEnabled);

  return {
    tree,
    summary,
    allGoals,
    summaryEnabled,
    isLoading: tree.isPending || (summaryEnabled && summary.isPending),
    isError: tree.isError || (summaryEnabled && summary.isError),
    isFetching: tree.isFetching || (summaryEnabled && summary.isFetching),
  };
}

export function GoalsPage() {
  const today = useProductToday();
  const [searchParams, setSearchParams] = useSearchParams();
  const view = goalViewFromParam(searchParams.get('view'));
  const selectedGoalId = parseSelectedGoalId(searchParams.get('goal'));

  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedStatuses, setSelectedStatuses] = useState<ObjectiveStatus[]>([]);

  const [sheetState, setSheetState] = useState<{ goalId: number; milestoneId: number | null } | null>(null);
  const [goalEditorState, setGoalEditorState] = useState<{ open: boolean; goal: GoalTreeNode | null }>({
    open: false,
    goal: null,
  });
  const [milestoneEditorState, setMilestoneEditorState] = useState<{
    open: boolean;
    goal: GoalTreeNode | null;
    milestone: MilestoneTreeNode | null;
  }>({ open: false, goal: null, milestone: null });
  const [deletingGoal, setDeletingGoal] = useState<GoalTreeNode | null>(null);
  const [deletingMilestone, setDeletingMilestone] = useState<{
    goal: GoalTreeNode;
    milestone: MilestoneTreeNode;
  } | null>(null);

  const { tree, summary, allGoals, summaryEnabled, isLoading, isError, isFetching } =
    useGoalsPageQueries(view, selectedGoalId);

  const visibleGoals = useMemo(
    () => filterGoals(allGoals, selectedGoalId, selectedStatuses, search),
    [allGoals, selectedGoalId, selectedStatuses, search],
  );
  const focusedGoal = findGoalById(visibleGoals, selectedGoalId);
  const inspectedGoal = useMemo(
    () => findGoalById(allGoals, sheetState?.goalId ?? null),
    [allGoals, sheetState],
  );

  const handleViewChange = (nextView: GoalViewMode) => {
    const next = new URLSearchParams(searchParams);
    next.set('view', nextView);
    setSearchParams(next, { replace: true });
  };

  const handleSelectGoalFilter = (goalId: number | null) => {
    const next = new URLSearchParams(searchParams);
    if (goalId === null) next.delete('goal');
    else next.set('goal', String(goalId));
    setSearchParams(next, { replace: true });
  };

  const handleToggleStatus = (status: ObjectiveStatus) => {
    setSelectedStatuses(prev =>
      prev.includes(status) ? prev.filter(item => item !== status) : [...prev, status],
    );
  };

  const handleClearFilters = () => {
    setSelectedStatuses([]);
    setSearch('');
    handleSelectGoalFilter(null);
  };

  const handleRetry = () => {
    void tree.refetch();
    if (summaryEnabled) void summary.refetch();
  };

  const hasActiveFilters = selectedStatuses.length > 0 || selectedGoalId !== null || search.trim().length > 0;

  return (
    <div className="flex min-w-0 w-full flex-col gap-5">
      <PageHeader
        title="Metas"
        description={VIEW_DESCRIPTIONS[view]}
        isLoading={isFetching}
      />

      <HeaderActions>
        <ViewSwitcher<GoalViewMode>
          views={VIEW_OPTIONS}
          value={view}
          onChange={handleViewChange}
          label="Alternar visão de metas"
        />
        <HeaderSearch
          label="Buscar metas"
          inputLabel="Buscar metas e marcos"
          placeholder="Buscar metas…"
          value={search}
          onChange={setSearch}
          open={searchOpen}
          onOpenChange={setSearchOpen}
        />
        <GoalFilterMenu
          goals={allGoals}
          selectedGoalId={selectedGoalId}
          selectedStatuses={selectedStatuses}
          onSelectGoal={handleSelectGoalFilter}
          onToggleStatus={handleToggleStatus}
          onClear={handleClearFilters}
        />
        <Button type="button" size="sm" onClick={() => setGoalEditorState({ open: true, goal: null })}>
          <Plus aria-hidden />
          Nova meta
        </Button>
      </HeaderActions>

      <GoalsViewContent
        view={view}
        today={today}
        isLoading={isLoading}
        isError={isError}
        allGoalsCount={allGoals.length}
        visibleGoals={visibleGoals}
        focusedGoal={focusedGoal}
        summaryData={summary.data}
        hasActiveFilters={hasActiveFilters}
        onRetry={handleRetry}
        onCreateGoal={() => setGoalEditorState({ open: true, goal: null })}
        onClearFilters={handleClearFilters}
        onOpenGoalDetail={(goal, milestoneId = null) => setSheetState({ goalId: goal.id, milestoneId })}
        onAddMilestone={goal => setMilestoneEditorState({ open: true, goal, milestone: null })}
        onEditGoal={goal => setGoalEditorState({ open: true, goal })}
        onDeleteGoal={setDeletingGoal}
        onEditMilestone={(goal, milestone) => setMilestoneEditorState({ open: true, goal, milestone })}
        onDeleteMilestone={(goal, milestone) => setDeletingMilestone({ goal, milestone })}
      />

      <GoalDetailSheet
        goal={inspectedGoal}
        initialMilestoneId={sheetState?.milestoneId ?? null}
        open={Boolean(inspectedGoal)}
        onOpenChange={open => {
          if (!open) setSheetState(null);
        }}
        onEditGoal={goal => setGoalEditorState({ open: true, goal })}
        onDeleteGoal={setDeletingGoal}
        onAddMilestone={goal => setMilestoneEditorState({ open: true, goal, milestone: null })}
        onEditMilestone={(goal, milestone) => setMilestoneEditorState({ open: true, goal, milestone })}
        onDeleteMilestone={(goal, milestone) => setDeletingMilestone({ goal, milestone })}
      />

      <GoalEditorDialog
        open={goalEditorState.open}
        goal={goalEditorState.goal}
        onOpenChange={open => setGoalEditorState(prev => ({ ...prev, open }))}
      />

      <MilestoneEditorDialog
        open={milestoneEditorState.open}
        goal={milestoneEditorState.goal}
        milestone={milestoneEditorState.milestone}
        onOpenChange={open => setMilestoneEditorState(prev => ({ ...prev, open }))}
      />

      <DeleteGoalConfirmDialog
        goal={deletingGoal}
        open={Boolean(deletingGoal)}
        onOpenChange={open => {
          if (!open) setDeletingGoal(null);
        }}
        onDeleted={() => {
          if (deletingGoal && sheetState?.goalId === deletingGoal.id) {
            setSheetState(null);
          }
          if (deletingGoal && selectedGoalId === deletingGoal.id) {
            handleSelectGoalFilter(null);
          }
          setDeletingGoal(null);
        }}
      />

      <DeleteMilestoneConfirmDialog
        goal={deletingMilestone?.goal ?? null}
        milestone={deletingMilestone?.milestone ?? null}
        open={Boolean(deletingMilestone)}
        onOpenChange={open => {
          if (!open) setDeletingMilestone(null);
        }}
        onDeleted={() => {
          if (deletingMilestone && sheetState?.milestoneId === deletingMilestone.milestone.id) {
            setSheetState(prev => (prev ? { ...prev, milestoneId: null } : null));
          }
          setDeletingMilestone(null);
        }}
      />
    </div>
  );
}

export default GoalsPage;
