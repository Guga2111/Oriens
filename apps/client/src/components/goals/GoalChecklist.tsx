import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useCreateMilestoneTask,
  useToggleMilestoneTask,
  useUpdateGoal,
  useUpdateMilestone,
} from '@/hooks/useGoals';
import { countOpenGoalMilestones, countOpenMilestoneTasks } from '@/lib/goal-checklist';
import type { ObjectiveStatus } from '@/lib/objectives';
import type { GoalTreeNode, MilestoneTaskView, MilestoneTreeNode } from '@/types/goals';
import { GoalChecklistCard } from './GoalChecklistCard';

type PendingConclusion =
  | { kind: 'goal'; goal: GoalTreeNode; openCount: number }
  | { kind: 'milestone'; goal: GoalTreeNode; milestone: MilestoneTreeNode; openCount: number };

export function GoalChecklistSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Carregando checklist de metas">
      {[0, 1].map(item => (
        <div key={item} className="space-y-4 rounded-lg border bg-card p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-8 rounded-md" />
            <Skeleton className="size-9 rounded-md" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-56" />
              <Skeleton className="h-3 w-40" />
            </div>
            <Skeleton className="h-7 w-28" />
          </div>
          <div className="space-y-2.5 border-t pt-4 pl-6">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-14 w-full rounded-lg" />
            <Skeleton className="h-4 w-44" />
          </div>
        </div>
      ))}
    </div>
  );
}

export interface GoalChecklistProps {
  goals: GoalTreeNode[];
  today: string;
  onOpenGoalDetail: (goal: GoalTreeNode, milestoneId?: number | null) => void;
  onAddMilestone: (goal: GoalTreeNode) => void;
  onEditGoal: (goal: GoalTreeNode) => void;
  onDeleteGoal: (goal: GoalTreeNode) => void;
  onEditMilestone: (goal: GoalTreeNode, milestone: MilestoneTreeNode) => void;
  onDeleteMilestone: (goal: GoalTreeNode, milestone: MilestoneTreeNode) => void;
}

export function GoalChecklist({
  goals,
  today,
  onOpenGoalDetail,
  onAddMilestone,
  onEditGoal,
  onDeleteGoal,
  onEditMilestone,
  onDeleteMilestone,
}: GoalChecklistProps) {
  const [actionError, setActionError] = useState<unknown>(null);
  const [busyTaskId, setBusyTaskId] = useState<number | null>(null);
  const [creatingTaskMilestoneId, setCreatingTaskMilestoneId] = useState<number | null>(null);
  const [pendingConclusion, setPendingConclusion] = useState<PendingConclusion | null>(null);

  const updateGoal = useUpdateGoal();
  const updateMilestone = useUpdateMilestone();
  const toggleTask = useToggleMilestoneTask();
  const createTask = useCreateMilestoneTask();

  const busy = updateGoal.isPending || updateMilestone.isPending;

  async function applyGoalStatus(goal: GoalTreeNode, status: ObjectiveStatus) {
    setActionError(null);
    try {
      await updateGoal.mutateAsync({ id: goal.id, version: goal.version, body: { status } });
      toast.success('Status da meta atualizado.');
    } catch (err) {
      setActionError(err);
    }
  }

  async function applyMilestoneStatus(
    goal: GoalTreeNode,
    milestone: MilestoneTreeNode,
    status: ObjectiveStatus,
  ) {
    setActionError(null);
    try {
      await updateMilestone.mutateAsync({
        goalId: goal.id,
        milestoneId: milestone.id,
        version: milestone.version,
        body: { status },
      });
      toast.success('Status do marco atualizado.');
    } catch (err) {
      setActionError(err);
    }
  }

  function handleGoalStatusChange(goal: GoalTreeNode, nextStatus: ObjectiveStatus) {
    if (nextStatus === goal.status) return;
    if (nextStatus === 'CONCLUDED') {
      const openCount = countOpenGoalMilestones(goal);
      if (openCount > 0) {
        setPendingConclusion({ kind: 'goal', goal, openCount });
        return;
      }
    }
    void applyGoalStatus(goal, nextStatus);
  }

  function handleMilestoneStatusChange(
    goal: GoalTreeNode,
    milestone: MilestoneTreeNode,
    nextStatus: ObjectiveStatus,
  ) {
    if (nextStatus === milestone.status) return;
    if (nextStatus === 'CONCLUDED') {
      const openCount = countOpenMilestoneTasks(milestone);
      if (openCount > 0) {
        setPendingConclusion({ kind: 'milestone', goal, milestone, openCount });
        return;
      }
    }
    void applyMilestoneStatus(goal, milestone, nextStatus);
  }

  async function handleToggleTask(task: MilestoneTaskView) {
    setActionError(null);
    setBusyTaskId(task.id);
    const nextStatus = task.status === 'CONCLUDED' ? 'PENDING' : 'CONCLUDED';
    try {
      await toggleTask.mutateAsync({ taskId: task.id, version: task.version, status: nextStatus });
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleCreateTask(
    milestoneId: number,
    title: string,
    key: string,
  ): Promise<{ ok: boolean; error?: unknown }> {
    setActionError(null);
    setCreatingTaskMilestoneId(milestoneId);
    try {
      await createTask.mutateAsync({ milestoneId, title, key });
      toast.success('Tarefa adicionada ao marco.');
      return { ok: true };
    } catch (err) {
      setActionError(err);
      return { ok: false, error: err };
    } finally {
      setCreatingTaskMilestoneId(null);
    }
  }

  return (
    <div className="space-y-4">
      {actionError !== null && <WorkFeedback error={actionError} />}

      {goals.map(goal => (
        <GoalChecklistCard
          key={goal.id}
          goal={goal}
          today={today}
          busy={busy}
          busyTaskId={busyTaskId}
          creatingTaskMilestoneId={creatingTaskMilestoneId}
          onGoalStatusChange={handleGoalStatusChange}
          onMilestoneStatusChange={handleMilestoneStatusChange}
          onToggleTask={task => void handleToggleTask(task)}
          onCreateTask={handleCreateTask}
          onOpenGoalDetail={onOpenGoalDetail}
          onAddMilestone={onAddMilestone}
          onEditGoal={onEditGoal}
          onDeleteGoal={onDeleteGoal}
          onEditMilestone={onEditMilestone}
          onDeleteMilestone={onDeleteMilestone}
        />
      ))}

      <ConfirmDialog
        open={Boolean(pendingConclusion)}
        onOpenChange={open => {
          if (!open) setPendingConclusion(null);
        }}
        title={
          pendingConclusion?.kind === 'goal'
            ? 'Concluir meta com marcos abertos?'
            : 'Concluir marco com tarefas abertas?'
        }
        objectName={
          pendingConclusion?.kind === 'goal'
            ? pendingConclusion.goal.title
            : (pendingConclusion?.milestone.title ?? '')
        }
        confirmLabel={pendingConclusion?.kind === 'goal' ? 'Concluir meta' : 'Concluir marco'}
        description={
          pendingConclusion?.kind === 'goal' ? (
            <>
              A meta <strong>{pendingConclusion.goal.title}</strong> ainda possui{' '}
              <strong>
                {pendingConclusion.openCount}{' '}
                {pendingConclusion.openCount === 1 ? 'marco aberto' : 'marcos abertos'}
              </strong>
              . Concluir a meta não concluirá os marcos automaticamente. Deseja continuar?
            </>
          ) : pendingConclusion?.kind === 'milestone' ? (
            <>
              O marco <strong>{pendingConclusion.milestone.title}</strong> ainda possui{' '}
              <strong>
                {pendingConclusion.openCount}{' '}
                {pendingConclusion.openCount === 1 ? 'tarefa aberta' : 'tarefas abertas'}
              </strong>
              . Concluir o marco não concluirá as tarefas automaticamente. Deseja continuar?
            </>
          ) : null
        }
        onConfirm={async () => {
          if (!pendingConclusion) return;
          if (pendingConclusion.kind === 'goal') {
            await applyGoalStatus(pendingConclusion.goal, 'CONCLUDED');
          } else {
            await applyMilestoneStatus(
              pendingConclusion.goal,
              pendingConclusion.milestone,
              'CONCLUDED',
            );
          }
          setPendingConclusion(null);
        }}
      />
    </div>
  );
}
