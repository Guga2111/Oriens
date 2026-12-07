import { useRef, useState } from 'react';
import { Archive, Clock, Pause, Play } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { SegmentedControl, type SegmentedOption } from '@/components/common/SegmentedControl';
import { WorkDatePicker } from '@/components/common/WorkDatePicker';
import { WorkSelect } from '@/components/common/WorkSelect';
import { useGoalsTree } from '@/hooks/useGoals';
import { apiError } from '@/lib/api-error';
import { findActivePause, HABIT_WEEKDAYS, latestSchedule } from '@/lib/habits';
import { parseTimeOfDay } from '@/lib/time-of-day';
import { cn } from '@/lib/utils';
import type { GoalTreeNode } from '@/types/goals';
import type { Habit, HabitCommand } from '@/types/statistics';

const TIME_SHORTCUTS = ['07:00', '12:00', '19:00', '21:00'] as const;
const WEEKLY_COUNTS = [1, 2, 3, 4, 5, 6, 7] as const;
const FREQUENCY_OPTIONS: readonly SegmentedOption<'fixed' | 'weekly'>[] = [
  { value: 'fixed', label: 'Dias fixos' },
  { value: 'weekly', label: 'Vezes por semana' },
];

function errorText(error: unknown): string {
  return apiError(error).message ?? 'Não foi possível salvar. Tente novamente.';
}

function HabitTimeInput({
  value,
  onChange,
  invalid,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  disabled: boolean;
}) {
  const normalized = value.trim() ? parseTimeOfDay(value) : null;
  return (
    <Field className="gap-2" data-invalid={invalid}>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor="habits-editor-time">Horário (opcional)</FieldLabel>
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-auto px-1 py-0 text-xs font-normal text-muted-foreground hover:bg-transparent hover:text-foreground max-md:min-h-0 max-md:min-w-0"
            disabled={disabled}
            onClick={() => onChange('')}
          >
            Remover horário
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-32 shrink-0">
          <Clock
            aria-hidden
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="habits-editor-time"
            type="text"
            inputMode="numeric"
            placeholder="Ex.: 07:00"
            className="h-8 pl-8 tabular-nums"
            value={value}
            disabled={disabled}
            aria-invalid={invalid}
            aria-describedby={invalid ? 'habits-editor-time-error' : undefined}
            onChange={event => onChange(event.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Atalhos de horário">
          {TIME_SHORTCUTS.map(preset => {
            const selected = normalized === preset;
            return (
              <Button
                key={preset}
                type="button"
                variant="outline"
                size="sm"
                aria-pressed={selected}
                className={cn(
                  'h-6 rounded-md px-2 text-xs font-normal tabular-nums max-md:min-h-0 max-md:min-w-0',
                  selected
                    ? 'border-primary bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary'
                    : 'border-border text-muted-foreground hover:bg-accent hover:text-foreground',
                )}
                disabled={disabled}
                onClick={() => onChange(selected ? '' : preset)}
              >
                {preset}
              </Button>
            );
          })}
        </div>
      </div>
      {invalid ? (
        <FieldError id="habits-editor-time-error">Informe um horário válido, como 07:00 ou 19:30.</FieldError>
      ) : (
        <FieldDescription className="text-xs">
          Sem horário, o item fica disponível o dia todo em Hoje.
        </FieldDescription>
      )}
    </Field>
  );
}

function FrequencySelector({
  mode,
  onModeChange,
  days,
  onDaysChange,
  target,
  onTargetChange,
  submitted,
  disabled,
}: {
  mode: 'fixed' | 'weekly';
  onModeChange: (value: 'fixed' | 'weekly') => void;
  days: string[];
  onDaysChange: (value: string[]) => void;
  target: string;
  onTargetChange: (value: string) => void;
  submitted: boolean;
  disabled: boolean;
}) {
  const freqSummary =
    mode === 'weekly'
      ? `${target}× por semana`
      : days.length === 7
        ? 'Todos os dias'
        : `${days.length} ${days.length === 1 ? 'dia' : 'dias'}/sem.`;
  const daysInvalid = mode === 'fixed' && submitted && days.length === 0;

  return (
    <Field className="gap-2.5" data-invalid={daysInvalid}>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel id="habits-editor-freq-label">Frequência</FieldLabel>
        <span className="text-xs tabular-nums text-muted-foreground">{freqSummary}</span>
      </div>
      <SegmentedControl
        label="Tipo de frequência"
        options={FREQUENCY_OPTIONS}
        value={mode}
        onChange={next => {
          if (!disabled) onModeChange(next);
        }}
        className="grid w-full grid-cols-2 [&>button]:h-7 [&>button]:w-full"
      />
      {mode === 'weekly' ? (
        <ToggleGroup
          variant="outline"
          size="sm"
          type="single"
          value={target}
          onValueChange={value => {
            if (value) onTargetChange(value);
          }}
          className="grid w-full grid-cols-7 gap-1.5"
          aria-label="Vezes por semana"
          disabled={disabled}
        >
          {WEEKLY_COUNTS.map(count => (
            <ToggleGroupItem
              key={count}
              value={String(count)}
              className="h-8 w-full px-0 text-xs tabular-nums max-md:min-w-0"
              aria-label={`${count} ${count === 1 ? 'vez' : 'vezes'} por semana`}
            >
              {count}×
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ) : (
        <ToggleGroup
          variant="outline"
          size="sm"
          type="multiple"
          value={days}
          onValueChange={onDaysChange}
          className="grid w-full grid-cols-7 gap-1.5"
          aria-label="Dias da semana"
          aria-invalid={daysInvalid}
          disabled={disabled}
        >
          {HABIT_WEEKDAYS.map((label, idx) => (
            <ToggleGroupItem
              key={label}
              value={String(idx + 1)}
              className="h-8 w-full px-0 text-xs max-md:min-w-0"
              aria-label={label}
            >
              {label.slice(0, 3)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      {daysInvalid ? (
        <FieldError>Escolha pelo menos um dia.</FieldError>
      ) : (
        <FieldDescription className="text-xs">
          {mode === 'fixed'
            ? 'Uma ocorrência em cada dia escolhido.'
            : 'Qualquer dia da semana; só vira falta quando a semana já não alcança a meta.'}
        </FieldDescription>
      )}
    </Field>
  );
}

function HabitDateRangeFields({
  today,
  startDate,
  endDate,
  submitted,
  onStartDateChange,
  onEndDateChange,
}: {
  today: string;
  startDate: string;
  endDate: string;
  submitted: boolean;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
}) {
  const startInvalid = submitted && startDate < today;
  const endInvalid = submitted && !!endDate && endDate < startDate;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field data-invalid={startInvalid}>
        <FieldLabel htmlFor="habits-editor-start">Começar em</FieldLabel>
        <WorkDatePicker
          id="habits-editor-start"
          label="Começar em"
          min={today}
          value={startDate}
          required
          onChange={onStartDateChange}
          invalid={startInvalid}
        />
      </Field>
      <Field data-invalid={endInvalid}>
        <FieldLabel htmlFor="habits-editor-end">Terminar em (opcional)</FieldLabel>
        <WorkDatePicker
          id="habits-editor-end"
          label="Terminar em"
          min={startDate}
          value={endDate}
          onChange={onEndDateChange}
          invalid={endInvalid}
        />
        {endInvalid && <FieldError>O término deve ser igual ou posterior ao início.</FieldError>}
      </Field>
    </div>
  );
}

function HabitEditorQuickActions({
  existing,
  today,
  pending,
  onClose,
  onRequestPause,
  onRequestResume,
  onRequestArchive,
}: {
  existing: Habit | null;
  today: string;
  pending: boolean;
  onClose: () => void;
  onRequestPause?: (habit: Habit) => void;
  onRequestResume?: (habit: Habit, startDate: string) => void;
  onRequestArchive?: (habit: Habit) => void;
}) {
  if (!existing || existing.archivedOn) return <div />;
  const activePause = findActivePause(existing, today);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {activePause && onRequestResume && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() => {
            onClose();
            onRequestResume(existing, activePause.startDate);
          }}
        >
          <Play aria-hidden className="size-3.5" />
          Retomar
        </Button>
      )}
      {!activePause && onRequestPause && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() => {
            onClose();
            onRequestPause(existing);
          }}
        >
          <Pause aria-hidden className="size-3.5" />
          Pausar
        </Button>
      )}
      {onRequestArchive && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() => {
            onClose();
            onRequestArchive(existing);
          }}
        >
          <Archive aria-hidden className="size-3.5" />
          Arquivar
        </Button>
      )}
    </div>
  );
}

function isEditorFormValid(params: {
  trimmedName: string;
  mode: 'fixed' | 'weekly';
  daysCount: number;
  timeInvalid: boolean;
  existing: Habit | null;
  today: string;
  startDate: string;
  endDate: string;
}): boolean {
  if (!params.trimmedName || params.trimmedName.length > 100) return false;
  if (params.mode === 'fixed' && params.daysCount === 0) return false;
  if (params.timeInvalid) return false;
  if (params.existing) return true;
  return params.startDate >= params.today && (!params.endDate || params.endDate >= params.startDate);
}

interface HabitEditorDialogProps {
  habit: Habit | 'new';
  today: string;
  pending: boolean;
  onClose: () => void;
  onSave: (command: HabitCommand) => Promise<unknown>;
  onRequestPause?: (habit: Habit) => void;
  onRequestResume?: (habit: Habit, startDate: string) => void;
  onRequestArchive?: (habit: Habit) => void;
}

function HabitGoalFields({
  goals,
  goalId,
  milestoneId,
  disabled,
  onGoalChange,
  onMilestoneChange,
}: {
  goals: GoalTreeNode[];
  goalId: number | null;
  milestoneId: number | null;
  disabled: boolean;
  onGoalChange: (nextGoalId: number | null) => void;
  onMilestoneChange: (nextMilestoneId: number | null) => void;
}) {
  const selectedGoal = goalId !== null ? goals.find(item => item.id === goalId) ?? null : null;
  const milestones = selectedGoal?.milestones ?? [];
  const showMilestones = selectedGoal !== null && milestones.length > 0;

  return (
    <Field className="gap-2">
      <FieldLabel htmlFor="habits-editor-goal">Meta e marco (opcional)</FieldLabel>
      <div className={cn('grid gap-2', showMilestones && 'sm:grid-cols-2')}>
        <WorkSelect
          id="habits-editor-goal"
          label="Meta (opcional)"
          value={goalId !== null ? String(goalId) : 'none'}
          disabled={disabled}
          onChange={value => {
            const nextGoal = value === 'none' ? null : Number(value);
            onGoalChange(nextGoal);
            onMilestoneChange(null);
          }}
          options={[
            { value: 'none', label: 'Sem meta (independente)' },
            ...goals.map(goal => ({ value: String(goal.id), label: goal.title })),
          ]}
        />

        {showMilestones && (
          <WorkSelect
            id="habits-editor-milestone"
            label="Marco (opcional)"
            value={milestoneId !== null ? String(milestoneId) : 'none'}
            disabled={disabled}
            onChange={value => onMilestoneChange(value === 'none' ? null : Number(value))}
            options={[
              { value: 'none', label: 'Direto na meta' },
              ...milestones.map(ms => ({ value: String(ms.id), label: ms.title })),
            ]}
          />
        )}
      </div>
      <FieldDescription className="text-xs">
        Cumprir o hábito não conclui a meta nem o marco.
      </FieldDescription>
    </Field>
  );
}

function initialEditorState(existing: Habit | null, today: string) {
  const schedule = existing ? latestSchedule(existing) : undefined;
  const isWeekly = schedule?.weeklyTarget != null;
  const rawDays = isWeekly ? [1, 2, 3, 4, 5, 6, 7] : (schedule?.weekdays ?? [1, 2, 3, 4, 5, 6, 7]);
  return {
    name: existing?.name ?? '',
    mode: (isWeekly ? 'weekly' : 'fixed') as 'fixed' | 'weekly',
    days: rawDays.map(String),
    target: String(schedule?.weeklyTarget ?? 3),
    startTime: (schedule?.startTime ?? '').slice(0, 5),
    startDate: today,
    goalId: existing?.goal?.id ?? null,
    milestoneId: existing?.milestone?.id ?? null,
  };
}

function buildHabitCommand(params: {
  existing: Habit | null;
  name: string;
  mode: 'fixed' | 'weekly';
  days: string[];
  target: string;
  startDate: string;
  endDate: string;
  parsedTime: string | null;
  goalId: number | null;
  milestoneId: number | null;
  key: string;
}): { command: HabitCommand; serialized: string } {
  const safeMilestoneId = params.goalId !== null ? params.milestoneId : null;
  const input = {
    name: params.name,
    weekdays: params.mode === 'weekly' ? null : params.days.map(Number),
    weeklyTarget: params.mode === 'weekly' ? Number(params.target) : null,
    startDate: params.startDate,
    endDate: params.endDate || null,
    startTime: params.parsedTime ? `${params.parsedTime}:00` : null,
    goalId: params.goalId,
    milestoneId: safeMilestoneId,
  };
  const command: HabitCommand = params.existing
    ? {
        action: 'update',
        habit: params.existing,
        name: input.name,
        weekdays: input.weekdays,
        weeklyTarget: input.weeklyTarget,
        startTime: input.startTime,
        goalId: input.goalId,
        milestoneId: input.milestoneId,
      }
    : { action: 'create', input, key: params.key };
  return { command, serialized: JSON.stringify(input) };
}

export function HabitEditorDialog({
  habit,
  today,
  pending,
  onClose,
  onSave,
  onRequestPause,
  onRequestResume,
  onRequestArchive,
}: HabitEditorDialogProps) {
  const existing = habit === 'new' ? null : habit;
  const initial = initialEditorState(existing, today);

  const [name, setName] = useState(initial.name);
  const [mode, setMode] = useState<'fixed' | 'weekly'>(initial.mode);
  const [days, setDays] = useState<string[]>(initial.days);
  const [target, setTarget] = useState(initial.target);
  const [startTime, setStartTime] = useState(initial.startTime);
  const [startDate, setStartDate] = useState(initial.startDate);
  const [endDate, setEndDate] = useState('');
  const [goalId, setGoalId] = useState<number | null>(initial.goalId);
  const [milestoneId, setMilestoneId] = useState<number | null>(initial.milestoneId);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const goalsQuery = useGoalsTree();
  const goals = goalsQuery.data?.goals ?? [];

  const idempotencyKey = useRef(crypto.randomUUID());
  const lastPayload = useRef('');

  const parsedTime = startTime.trim() ? parseTimeOfDay(startTime) : null;
  const timeInvalid = startTime.trim().length > 0 && !parsedTime;
  const trimmedName = name.trim();
  const nameInvalid = submitted && !trimmedName;
  const valid = isEditorFormValid({
    trimmedName,
    mode,
    daysCount: days.length,
    timeInvalid,
    existing,
    today,
    startDate,
    endDate,
  });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    setError('');
    if (!valid) return;

    const preview = buildHabitCommand({
      existing,
      name: trimmedName,
      mode,
      days,
      target,
      startDate,
      endDate,
      parsedTime,
      goalId,
      milestoneId,
      key: idempotencyKey.current,
    });
    if (lastPayload.current && lastPayload.current !== preview.serialized) {
      idempotencyKey.current = crypto.randomUUID();
    }
    lastPayload.current = preview.serialized;
    const { command } = buildHabitCommand({
      existing,
      name: trimmedName,
      mode,
      days,
      target,
      startDate,
      endDate,
      parsedTime,
      goalId,
      milestoneId,
      key: idempotencyKey.current,
    });

    try {
      await onSave(command);
      onClose();
    } catch (caught) {
      setError(errorText(caught));
    }
  };

  const formId = existing ? `edit-habit-form-${existing.id}` : 'create-habit-form';

  return (
    <ResponsiveDialog
      open
      onOpenChange={next => {
        if (!next && !pending) onClose();
      }}
      title={existing ? 'Editar hábito' : 'Novo hábito'}
      description={
        existing
          ? 'Alterações na frequência ou no horário valem a partir de amanhã; o histórico será preservado.'
          : 'No máximo uma execução por dia. Sem registro de dias anteriores ao cadastro.'
      }
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <HabitEditorQuickActions
            existing={existing}
            today={today}
            pending={pending}
            onClose={onClose}
            onRequestPause={onRequestPause}
            onRequestResume={onRequestResume}
            onRequestArchive={onRequestArchive}
          />

          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" form={formId} disabled={pending}>
              {pending ? 'Salvando…' : 'Salvar hábito'}
            </Button>
          </div>
        </div>
      }
    >
      <form id={formId} className="flex flex-col gap-4" onSubmit={event => void handleSubmit(event)}>
        <FieldGroup>
          <Field data-invalid={nameInvalid}>
            <FieldLabel htmlFor="habits-editor-name">Nome</FieldLabel>
            <Input
              id="habits-editor-name"
              autoFocus
              value={name}
              maxLength={100}
              aria-invalid={nameInvalid}
              onChange={event => setName(event.target.value)}
            />
            {nameInvalid && <FieldError>Informe o nome do hábito.</FieldError>}
          </Field>

          <FrequencySelector
            mode={mode}
            onModeChange={setMode}
            days={days}
            onDaysChange={setDays}
            target={target}
            onTargetChange={setTarget}
            submitted={submitted}
            disabled={pending}
          />

          <HabitTimeInput
            value={startTime}
            onChange={setStartTime}
            invalid={submitted && timeInvalid}
            disabled={pending}
          />

          <HabitGoalFields
            goals={goals}
            goalId={goalId}
            milestoneId={milestoneId}
            disabled={pending}
            onGoalChange={setGoalId}
            onMilestoneChange={setMilestoneId}
          />

          {!existing && (
            <HabitDateRangeFields
              today={today}
              startDate={startDate}
              endDate={endDate}
              submitted={submitted}
              onStartDateChange={setStartDate}
              onEndDateChange={setEndDate}
            />
          )}
        </FieldGroup>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </form>
    </ResponsiveDialog>
  );
}

export function HabitPauseDialog({
  habit,
  today,
  pending,
  onClose,
  onSave,
}: {
  habit: Habit;
  today: string;
  pending: boolean;
  onClose: () => void;
  onSave: (command: HabitCommand) => Promise<unknown>;
}) {
  const minStart = habit.startDate > today ? habit.startDate : today;
  const [startDate, setStartDate] = useState(minStart);
  const [endDate, setEndDate] = useState(minStart);
  const [error, setError] = useState('');

  const valid =
    !!startDate &&
    !!endDate &&
    startDate >= minStart &&
    endDate >= startDate &&
    (!habit.endDate || endDate <= habit.endDate);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) {
      setError('Escolha um intervalo de pausa válido dentro da vigência do hábito.');
      return;
    }
    try {
      await onSave({ action: 'pause', habit, startDate, endDate });
      onClose();
    } catch (caught) {
      setError(errorText(caught));
    }
  };

  const formId = `pause-habit-form-${habit.id}`;

  return (
    <ResponsiveDialog
      open
      onOpenChange={next => {
        if (!next && !pending) onClose();
      }}
      title={`Pausar ${habit.name}`}
      description="Dias em pausa não quebram a sequência nem entram nas ocorrências previstas. Você pode retomar quando quiser."
      footer={
        <>
          <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} disabled={pending}>
            {pending ? 'Salvando…' : 'Salvar pausa'}
          </Button>
        </>
      }
    >
      <form id={formId} className="flex flex-col gap-4" onSubmit={event => void handleSubmit(event)}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="habits-pause-start">Início da pausa</FieldLabel>
            <WorkDatePicker
              id="habits-pause-start"
              label="Início da pausa"
              required
              min={minStart}
              max={habit.endDate ?? undefined}
              value={startDate}
              onChange={setStartDate}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="habits-pause-end">Fim da pausa</FieldLabel>
            <WorkDatePicker
              id="habits-pause-end"
              label="Fim da pausa"
              required
              min={startDate}
              max={habit.endDate ?? undefined}
              value={endDate}
              onChange={setEndDate}
            />
          </Field>
        </FieldGroup>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </form>
    </ResponsiveDialog>
  );
}
