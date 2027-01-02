import { useState, type FormEvent } from 'react';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DraftDialog } from '@/components/common/DraftDialog';
import { WorkDatePicker } from '@/components/common/WorkDatePicker';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { ObjectiveStatusPicker } from '@/components/projects/ObjectiveProperties';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useCreationAttempt } from '@/hooks/useCreationAttempt';
import {
  useCreateGoal,
  useCreateMilestone,
  useDeleteGoal,
  useDeleteMilestone,
  useGoalsTree,
  useUpdateGoal,
  useUpdateMilestone,
} from '@/hooks/useGoals';
import { GoalIcon } from '@/components/goals/GoalIcon';
import {
  formatGoalPeriod,
  GOAL_ICONS,
  isMilestoneOutOfGoalRange,
  normalizeGoalIconKey,
  validateGoalFields,
} from '@/lib/goal-icons';
import type { ObjectiveStatus } from '@/lib/objectives';
import { cn } from '@/lib/utils';
import type {
  CreateGoalInput,
  CreateMilestoneInput,
  GoalIconKey,
  GoalTreeNode,
  MilestoneTreeNode,
  PatchGoalInput,
  PatchMilestoneInput,
} from '@/types/goals';

interface GoalDraft {
  title: string;
  description: string;
  completionCriteria: string;
  category: string;
  icon: GoalIconKey;
  startDate: string;
  dueDate: string;
  status: ObjectiveStatus;
}

interface MilestoneDraft {
  title: string;
  description: string;
  completionCriteria: string;
  startDate: string;
  dueDate: string;
  status: ObjectiveStatus;
}

const EMPTY_GOAL_DRAFT: GoalDraft = {
  title: '',
  description: '',
  completionCriteria: '',
  category: '',
  icon: 'target',
  startDate: '',
  dueDate: '',
  status: 'PENDING',
};

const EMPTY_MILESTONE_DRAFT: MilestoneDraft = {
  title: '',
  description: '',
  completionCriteria: '',
  startDate: '',
  dueDate: '',
  status: 'PENDING',
};

function goalDraftOf(goal: GoalTreeNode): GoalDraft {
  return {
    title: goal.title,
    description: goal.description ?? '',
    completionCriteria: goal.completionCriteria ?? '',
    category: goal.category ?? '',
    icon: normalizeGoalIconKey(goal.icon),
    startDate: goal.startDate ?? '',
    dueDate: goal.dueDate ?? '',
    status: goal.status,
  };
}

function milestoneDraftOf(milestone: MilestoneTreeNode): MilestoneDraft {
  return {
    title: milestone.title,
    description: milestone.description ?? '',
    completionCriteria: milestone.completionCriteria ?? '',
    startDate: milestone.startDate ?? '',
    dueDate: milestone.dueDate ?? '',
    status: milestone.status,
  };
}

function sameDraft<T extends object>(left: T, right: T): boolean {
  return (Object.keys(left) as (keyof T)[]).every(key => left[key] === right[key]);
}

function GoalIconPicker({
  value,
  onChange,
  disabled,
}: {
  value: GoalIconKey;
  onChange: (icon: GoalIconKey) => void;
  disabled: boolean;
}) {
  return (
    <Field>
      <FieldLabel id="goal-icon-picker-label">Ícone</FieldLabel>
      <div
        role="group"
        aria-labelledby="goal-icon-picker-label"
        className="grid w-full grid-cols-6 gap-1.5"
      >
        {GOAL_ICONS.map(entry => {
          const Icon = entry.icon;
          const selected = value === entry.key;
          return (
            <Button
              key={entry.key}
              type="button"
              variant={selected ? 'default' : 'outline'}
              size="sm"
              className={cn(
                'h-9 w-full px-0 max-md:min-w-0',
                !selected && 'text-muted-foreground hover:text-foreground',
              )}
              aria-label={`Ícone ${entry.label}`}
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => onChange(entry.key)}
            >
              <Icon aria-hidden className="size-4" />
            </Button>
          );
        })}
      </div>
    </Field>
  );
}

function GoalPeriodFields({
  idPrefix,
  startDate,
  dueDate,
  dateError,
  disabled,
  onChange,
}: {
  idPrefix: string;
  startDate: string;
  dueDate: string;
  dateError: string;
  disabled: boolean;
  onChange: (start: string, due: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field data-invalid={!!dateError || undefined}>
          <FieldLabel htmlFor={`${idPrefix}-start`}>Data de início</FieldLabel>
          <WorkDatePicker
            id={`${idPrefix}-start`}
            label="Data de início"
            value={startDate}
            max={dueDate || undefined}
            disabled={disabled}
            invalid={!!dateError}
            onChange={next => onChange(next, dueDate)}
          />
        </Field>
        <Field data-invalid={!!dateError || undefined}>
          <FieldLabel htmlFor={`${idPrefix}-due`}>Data de término</FieldLabel>
          <WorkDatePicker
            id={`${idPrefix}-due`}
            label="Data de término"
            value={dueDate}
            min={startDate || undefined}
            disabled={disabled}
            invalid={!!dateError}
            onChange={next => onChange(startDate, next)}
          />
        </Field>
      </div>
      {dateError && <FieldError>{dateError}</FieldError>}
    </div>
  );
}

function GoalFormFields({
  idPrefix,
  draft,
  errors,
  disabled,
  onChange,
}: {
  idPrefix: string;
  draft: GoalDraft;
  errors: { titleError: string; categoryError: string; dateError: string };
  disabled: boolean;
  onChange: (draft: GoalDraft) => void;
}) {
  return (
    <FieldGroup className="gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
        <Field className="sm:col-span-3" data-invalid={!!errors.titleError || undefined}>
          <FieldLabel htmlFor={`${idPrefix}-title`}>Título da meta</FieldLabel>
          <Input
            id={`${idPrefix}-title`}
            autoFocus
            maxLength={200}
            value={draft.title}
            disabled={disabled}
            aria-invalid={!!errors.titleError || undefined}
            placeholder="Ex.: Tornar-se Engenheiro de Software Júnior"
            onChange={e => onChange({ ...draft, title: e.target.value })}
          />
          {errors.titleError && <FieldError>{errors.titleError}</FieldError>}
        </Field>

        <Field className="sm:col-span-2" data-invalid={!!errors.categoryError || undefined}>
          <FieldLabel htmlFor={`${idPrefix}-category`}>Categoria</FieldLabel>
          <Input
            id={`${idPrefix}-category`}
            maxLength={60}
            value={draft.category}
            disabled={disabled}
            aria-invalid={!!errors.categoryError || undefined}
            placeholder="Ex.: Carreira, Saúde"
            onChange={e => onChange({ ...draft, category: e.target.value })}
          />
          {errors.categoryError && <FieldError>{errors.categoryError}</FieldError>}
        </Field>
      </div>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-description`}>Descrição</FieldLabel>
        <Textarea
          id={`${idPrefix}-description`}
          rows={2}
          maxLength={10000}
          value={draft.description}
          disabled={disabled}
          placeholder="Contexto ou motivação desta meta…"
          onChange={e => onChange({ ...draft, description: e.target.value })}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-criteria`}>Critério de conclusão</FieldLabel>
        <Textarea
          id={`${idPrefix}-criteria`}
          rows={2}
          maxLength={10000}
          value={draft.completionCriteria}
          disabled={disabled}
          placeholder="Como você saberá que alcançou esta meta?"
          onChange={e => onChange({ ...draft, completionCriteria: e.target.value })}
        />
      </Field>

      <Field>
        <FieldLabel>Status</FieldLabel>
        <div>
          <ObjectiveStatusPicker
            label="Status da meta"
            value={draft.status}
            disabled={disabled}
            onChange={status => onChange({ ...draft, status })}
          />
        </div>
      </Field>

      <GoalIconPicker
        value={draft.icon}
        disabled={disabled}
        onChange={icon => onChange({ ...draft, icon })}
      />

      <GoalPeriodFields
        idPrefix={idPrefix}
        startDate={draft.startDate}
        dueDate={draft.dueDate}
        dateError={errors.dateError}
        disabled={disabled}
        onChange={(startDate, dueDate) => onChange({ ...draft, startDate, dueDate })}
      />
    </FieldGroup>
  );
}

function buildGoalPatch(draft: GoalDraft, base: GoalDraft): PatchGoalInput {
  const body: PatchGoalInput = {};
  if (draft.title.trim() !== base.title) body.title = draft.title.trim();
  if (draft.description.trim() !== base.description) body.description = draft.description.trim() || null;
  if (draft.completionCriteria.trim() !== base.completionCriteria) {
    body.completionCriteria = draft.completionCriteria.trim() || null;
  }
  if (draft.category.trim() !== base.category) body.category = draft.category.trim() || null;
  if (draft.icon !== base.icon) body.icon = draft.icon;
  if (draft.startDate !== base.startDate) body.startDate = draft.startDate || null;
  if (draft.dueDate !== base.dueDate) body.dueDate = draft.dueDate || null;
  if (draft.status !== base.status) body.status = draft.status;
  return body;
}

export function GoalEditorDialog({
  open,
  onOpenChange,
  goal,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal?: GoalTreeNode | null;
}) {
  if (!open) return null;
  return <GoalEditorForm key={goal ? `edit-${goal.id}-${goal.version}` : 'new'} goal={goal ?? null} onClose={() => onOpenChange(false)} />;
}

function GoalEditorForm({ goal, onClose }: { goal: GoalTreeNode | null; onClose: () => void }) {
  const [base, setBase] = useState<GoalTreeNode | null>(goal);
  const initial = base ? goalDraftOf(base) : EMPTY_GOAL_DRAFT;
  const [draft, setDraft] = useState<GoalDraft>(initial);
  const [errors, setErrors] = useState({ titleError: '', categoryError: '', dateError: '' });
  const [notice, setNotice] = useState('');

  const createGoal = useCreateGoal();
  const updateGoal = useUpdateGoal();
  const tree = useGoalsTree(28, Boolean(base));
  const attempt = useCreationAttempt();

  const busy = createGoal.isPending || updateGoal.isPending;
  const dirty = !sameDraft(draft, initial);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const validation = validateGoalFields({
      title: draft.title,
      category: draft.category,
      startDate: draft.startDate,
      dueDate: draft.dueDate,
      entityLabel: 'meta',
    });
    setErrors(validation);
    if (validation.titleError || validation.categoryError || validation.dateError) return;

    if (!base) {
      const body: CreateGoalInput = {
        title: draft.title.trim(),
        description: draft.description.trim() || null,
        completionCriteria: draft.completionCriteria.trim() || null,
        category: draft.category.trim() || null,
        icon: draft.icon,
        startDate: draft.startDate || null,
        dueDate: draft.dueDate || null,
        status: draft.status,
      };
      try {
        await createGoal.mutateAsync(attempt.prepare(body));
        toast.success('Meta criada.');
        attempt.reset();
        onClose();
      } catch (err) {
        attempt.failed(err);
      }
      return;
    }

    const patch = buildGoalPatch(draft, initial);
    try {
      await updateGoal.mutateAsync({ id: base.id, version: base.version, body: patch });
      toast.success('Meta atualizada.');
      onClose();
    } catch {
      // Draft and version remain preserved for review or reload.
    }
  }

  const mutationError = base ? updateGoal.error : createGoal.error;
  const formId = base ? `edit-goal-form-${base.id}` : 'create-goal-form';

  return (
    <DraftDialog
      open
      onOpenChange={next => {
        if (!next) onClose();
      }}
      title={base ? 'Editar meta' : 'Nova meta'}
      description={
        base
          ? 'Atualize os dados da meta. O status permanece sob seu controle manual.'
          : 'Defina o resultado que você quer alcançar, o ícone e o período opcional.'
      }
      dirty={dirty}
      busy={busy}
      uncertain={attempt.uncertain}
      footer={
        <Button type="submit" form={formId} disabled={busy || (Boolean(base) && !dirty)}>
          {busy
            ? 'Salvando…'
            : base
              ? 'Salvar meta'
              : attempt.uncertain
                ? 'Reenviar meta'
                : 'Criar meta'}
        </Button>
      }
    >
      <form id={formId} noValidate className="space-y-4" onSubmit={event => void handleSubmit(event)}>
        <GoalFormFields
          idPrefix={base ? `goal-${base.id}` : 'new-goal'}
          draft={draft}
          errors={errors}
          disabled={busy || attempt.uncertain}
          onChange={setDraft}
        />
        <WorkFeedback
          message={
            notice ||
            (attempt.uncertain
              ? 'Confirmação indisponível. Reenvie a mesma meta para evitar duplicação.'
              : undefined)
          }
          error={mutationError}
          retry={
            base
              ? () => {
                  void tree.refetch().then(result => {
                    const fresh = result.data?.goals.find(item => item.id === base.id);
                    if (fresh) {
                      setBase(fresh);
                      setNotice(
                        `Dados recarregados. Título atual: ${fresh.title}. Revise o rascunho preservado antes de salvar.`,
                      );
                      updateGoal.reset();
                    }
                  });
                }
              : undefined
          }
        />
      </form>
    </DraftDialog>
  );
}

function buildMilestonePatch(draft: MilestoneDraft, base: MilestoneDraft): PatchMilestoneInput {
  const body: PatchMilestoneInput = {};
  if (draft.title.trim() !== base.title) body.title = draft.title.trim();
  if (draft.description.trim() !== base.description) body.description = draft.description.trim() || null;
  if (draft.completionCriteria.trim() !== base.completionCriteria) {
    body.completionCriteria = draft.completionCriteria.trim() || null;
  }
  if (draft.startDate !== base.startDate) body.startDate = draft.startDate || null;
  if (draft.dueDate !== base.dueDate) body.dueDate = draft.dueDate || null;
  if (draft.status !== base.status) body.status = draft.status;
  return body;
}

export function MilestoneEditorDialog({
  open,
  onOpenChange,
  goal,
  milestone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: GoalTreeNode | null;
  milestone?: MilestoneTreeNode | null;
}) {
  if (!open || !goal) return null;
  return (
    <MilestoneEditorForm
      key={milestone ? `edit-ms-${milestone.id}-${milestone.version}` : `new-ms-${goal.id}`}
      goal={goal}
      milestone={milestone ?? null}
      onClose={() => onOpenChange(false)}
    />
  );
}

function MilestoneFormFields({
  goal,
  formId,
  draft,
  errors,
  outOfRange,
  disabled,
  onChange,
}: {
  goal: GoalTreeNode;
  formId: string;
  draft: MilestoneDraft;
  errors: { titleError: string; dateError: string };
  outOfRange: boolean;
  disabled: boolean;
  onChange: (draft: MilestoneDraft) => void;
}) {
  return (
    <FieldGroup className="gap-4">
      <div className="flex items-center gap-2.5 rounded-lg border bg-muted/35 px-3 py-2 text-xs">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-card text-muted-foreground shadow-sm">
          <GoalIcon icon={goal.icon} aria-hidden className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-foreground">{goal.title}</p>
          <p className="tabular-nums text-muted-foreground">
            {formatGoalPeriod(goal.startDate, goal.dueDate, true)}
          </p>
        </div>
      </div>

      <Field data-invalid={!!errors.titleError || undefined}>
        <FieldLabel htmlFor={`${formId}-title`}>Título do marco</FieldLabel>
        <Input
          id={`${formId}-title`}
          autoFocus
          maxLength={200}
          value={draft.title}
          disabled={disabled}
          aria-invalid={!!errors.titleError || undefined}
          placeholder="Ex.: 01 Fundamentos"
          onChange={e => onChange({ ...draft, title: e.target.value })}
        />
        {errors.titleError && <FieldError>{errors.titleError}</FieldError>}
      </Field>

      <Field>
        <FieldLabel htmlFor={`${formId}-description`}>Descrição</FieldLabel>
        <Textarea
          id={`${formId}-description`}
          rows={3}
          maxLength={10000}
          value={draft.description}
          disabled={disabled}
          placeholder="O que este marco representa?"
          onChange={e => onChange({ ...draft, description: e.target.value })}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={`${formId}-criteria`}>Critério de conclusão</FieldLabel>
        <Textarea
          id={`${formId}-criteria`}
          rows={2}
          maxLength={10000}
          value={draft.completionCriteria}
          disabled={disabled}
          placeholder="Critério objetivo para concluir este marco"
          onChange={e => onChange({ ...draft, completionCriteria: e.target.value })}
        />
      </Field>

      <Field>
        <FieldLabel>Status</FieldLabel>
        <div>
          <ObjectiveStatusPicker
            label="Status do marco"
            value={draft.status}
            disabled={disabled}
            onChange={status => onChange({ ...draft, status })}
          />
        </div>
      </Field>

      <GoalPeriodFields
        idPrefix={formId}
        startDate={draft.startDate}
        dueDate={draft.dueDate}
        dateError={errors.dateError}
        disabled={disabled}
        onChange={(startDate, dueDate) => onChange({ ...draft, startDate, dueDate })}
      />

      {outOfRange && (
        <Alert role="status" className="border-now/50 bg-now/10 text-foreground">
          <AlertTriangle aria-hidden className="size-4 text-now" />
          <AlertDescription>
            As datas deste marco saem do período definido para a meta. Isso é permitido, mas o marco ficará sinalizado fora do período da meta.
          </AlertDescription>
        </Alert>
      )}
    </FieldGroup>
  );
}

function MilestoneEditorForm({
  goal,
  milestone,
  onClose,
}: {
  goal: GoalTreeNode;
  milestone: MilestoneTreeNode | null;
  onClose: () => void;
}) {
  const [base, setBase] = useState<MilestoneTreeNode | null>(milestone);
  const initial = base ? milestoneDraftOf(base) : EMPTY_MILESTONE_DRAFT;
  const [draft, setDraft] = useState<MilestoneDraft>(initial);
  const [errors, setErrors] = useState({ titleError: '', categoryError: '', dateError: '' });
  const [notice, setNotice] = useState('');

  const createMilestone = useCreateMilestone();
  const updateMilestone = useUpdateMilestone();
  const tree = useGoalsTree(28, Boolean(base));
  const attempt = useCreationAttempt();

  const busy = createMilestone.isPending || updateMilestone.isPending;
  const dirty = !sameDraft(draft, initial);
  const outOfRange = isMilestoneOutOfGoalRange(draft.startDate, draft.dueDate, goal.startDate, goal.dueDate);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const validation = validateGoalFields({
      title: draft.title,
      startDate: draft.startDate,
      dueDate: draft.dueDate,
      entityLabel: 'marco',
    });
    setErrors(validation);
    if (validation.titleError || validation.dateError) return;

    if (!base) {
      const body: CreateMilestoneInput = {
        title: draft.title.trim(),
        description: draft.description.trim() || null,
        completionCriteria: draft.completionCriteria.trim() || null,
        startDate: draft.startDate || null,
        dueDate: draft.dueDate || null,
        status: draft.status,
      };
      try {
        await createMilestone.mutateAsync({ goalId: goal.id, ...attempt.prepare(body) });
        toast.success('Marco criado.');
        attempt.reset();
        onClose();
      } catch (err) {
        attempt.failed(err);
      }
      return;
    }

    const patch = buildMilestonePatch(draft, initial);
    try {
      await updateMilestone.mutateAsync({
        goalId: goal.id,
        milestoneId: base.id,
        version: base.version,
        body: patch,
      });
      toast.success('Marco atualizado.');
      onClose();
    } catch {
      // Draft preserved on error/conflict.
    }
  }

  const mutationError = base ? updateMilestone.error : createMilestone.error;
  const formId = base ? `edit-milestone-form-${base.id}` : `create-milestone-form-${goal.id}`;
  const submitLabel = busy
    ? 'Salvando…'
    : base
      ? 'Salvar marco'
      : attempt.uncertain
        ? 'Reenviar marco'
        : 'Criar marco';

  return (
    <DraftDialog
      open
      onOpenChange={next => {
        if (!next) onClose();
      }}
      title={base ? 'Editar marco' : 'Novo marco'}
      description={`Marco da meta "${goal.title}".`}
      dirty={dirty}
      busy={busy}
      uncertain={attempt.uncertain}
      footer={
        <Button type="submit" form={formId} disabled={busy || (Boolean(base) && !dirty)}>
          {submitLabel}
        </Button>
      }
    >
      <form id={formId} noValidate className="space-y-4" onSubmit={event => void handleSubmit(event)}>
        <MilestoneFormFields
          goal={goal}
          formId={formId}
          draft={draft}
          errors={errors}
          outOfRange={outOfRange}
          disabled={busy || attempt.uncertain}
          onChange={setDraft}
        />

        <WorkFeedback
          message={
            notice ||
            (attempt.uncertain
              ? 'Confirmação indisponível. Reenvie o mesmo marco para evitar duplicação.'
              : undefined)
          }
          error={mutationError}
          retry={
            base
              ? () => {
                  void tree.refetch().then(result => {
                    const freshGoal = result.data?.goals.find(item => item.id === goal.id);
                    const freshMs = freshGoal?.milestones.find(item => item.id === base.id);
                    if (freshMs) {
                      setBase(freshMs);
                      setNotice(
                        `Dados recarregados. Título atual: ${freshMs.title}. Revise o rascunho preservado antes de salvar.`,
                      );
                      updateMilestone.reset();
                    }
                  });
                }
              : undefined
          }
        />
      </form>
    </DraftDialog>
  );
}

function formatDetachCounts(habitsCount: number, tasksCount: number): string {
  const habitText = `${habitsCount} ${habitsCount === 1 ? 'hábito' : 'hábitos'}`;
  const taskText = `${tasksCount} ${tasksCount === 1 ? 'tarefa' : 'tarefas'}`;
  return `${habitText} e ${taskText}`;
}

export function DeleteGoalConfirmDialog({
  goal,
  open,
  onOpenChange,
  onDeleted,
}: {
  goal: GoalTreeNode | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const remove = useDeleteGoal();
  if (!goal) return null;

  const milestonesCount = goal.milestones.length;
  const countsText = formatDetachCounts(goal.linkedHabitsCount, goal.linkedTasksCount);

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Excluir meta?"
      objectName={goal.title}
      confirmLabel="Excluir meta"
      error={remove.error}
      description={
        <>
          Excluir <strong>{goal.title}</strong> removerá a meta
          {milestonesCount > 0 && ` e ${milestonesCount} ${milestonesCount === 1 ? 'marco' : 'marcos'}`}. Serão
          desvinculados <strong>{countsText}</strong>. Nenhum hábito ou tarefa será apagado.
        </>
      }
      onConfirm={async () => {
        await remove.mutateAsync({ id: goal.id, version: goal.version });
        toast.success('Meta excluída.');
        onDeleted?.();
      }}
    />
  );
}

export function DeleteMilestoneConfirmDialog({
  goal,
  milestone,
  open,
  onOpenChange,
  onDeleted,
}: {
  goal: GoalTreeNode | null;
  milestone: MilestoneTreeNode | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const remove = useDeleteMilestone();
  if (!goal || !milestone) return null;

  const countsText = formatDetachCounts(milestone.linkedHabitsCount, milestone.linkedTasksCount);

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Excluir marco?"
      objectName={milestone.title}
      confirmLabel="Excluir marco"
      error={remove.error}
      description={
        <>
          Excluir o marco <strong>{milestone.title}</strong> desvinculará <strong>{countsText}</strong>. Nenhum hábito
          ou tarefa será apagado.
        </>
      }
      onConfirm={async () => {
        await remove.mutateAsync({
          goalId: goal.id,
          milestoneId: milestone.id,
          version: milestone.version,
        });
        toast.success('Marco excluído.');
        onDeleted?.();
      }}
    />
  );
}
