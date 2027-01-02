import { useEffect, useRef, useState } from 'react';
import { Archive, ArchiveRestore, Check, ChevronLeft, ChevronRight, Clock, Pause, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Field, FieldGroup, FieldLabel, FieldDescription, FieldError } from '@/components/ui/field';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { WorkDatePicker } from '@/components/common/WorkDatePicker';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useHabitStatistics, useHabitWrites } from '@/hooks/useStatistics';
import { AnalysisEmpty, QueryContent } from './AnalysisPrimitives';
import { formatRate, fullDate, intervalDays, rate, shortDate } from '@/lib/statistics';
import { parseTimeOfDay } from '@/lib/time-of-day';
import { cn } from '@/lib/utils';
import type { Habit, HabitCommand, HabitSchedule, HabitState, Interval } from '@/types/statistics';
import { toast } from 'sonner';
import { apiError } from '@/lib/api-error';

const states: Record<HabitState, string> = { DONE: 'Realizado', PENDING: 'Hoje em andamento', MISSED: 'Não realizado', OPTIONAL: 'Dia livre', OFF: 'Não programado', PAUSED: 'Em pausa', OUTSIDE: 'Fora da vigência' };
const executable: HabitState[] = ['DONE', 'PENDING', 'MISSED', 'OPTIONAL'];
// The matrix sizes cells in .habit-matrix (index.css); neutralise the data-table padding, row rules and hover.
const matrixRow = 'border-0 hover:bg-transparent';
const matrixCell = 'h-auto p-px';
const weekdays = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const TIME_SHORTCUTS = ['07:00', '09:00', '12:00', '19:00', '21:00'] as const;
const frequency = (schedule?: HabitSchedule) => schedule?.weeklyTarget ? `${schedule.weeklyTarget}x por semana, em qualquer dia` : schedule?.weekdays.map(d => weekdays[d - 1].slice(0, 3)).join(' · ');
const errorText = (error: unknown) => apiError(error).message ?? 'Não foi possível salvar. Tente novamente.';

export function HabitMatrix({ habits, period, today, onManage, compact = false }: { habits: Habit[]; period: Interval; today: string; onManage: () => void; compact?: boolean }) {
  const write = useHabitWrites(), allDates = intervalDays(period), matrix = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(7), [lastDate, setLastDate] = useState(period.endDate);
  const shownPeriod = `${period.startDate}/${period.endDate}`, [pagedPeriod, setPagedPeriod] = useState(shownPeriod);
  if (shownPeriod !== pagedPeriod) { setPagedPeriod(shownPeriod); setLastDate(period.endDate); }
  useEffect(() => {
    const element = matrix.current;
    if (!element) return;
    // Reserve 140px for the habit name; each day keeps its full touch target plus spacing.
    const measure = () => setColumns(Math.max(1, Math.min(14, Math.floor((element.clientWidth - 148) / ((parseFloat(getComputedStyle(element).getPropertyValue('--habit-cell')) || 28) + 3)))));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const end = Math.max(0, allDates.indexOf(lastDate < period.startDate || lastDate > period.endDate ? period.endDate : lastDate));
  const dates = allDates.slice(Math.max(0, end - columns + 1), end + 1);
  const first = end - dates.length + 1;
  const visibleDates = new Set(dates);
  const visible = compact ? habits.filter(h => h.expected > 0 || !h.archivedOn).slice(0, 4) : habits;
  return <div className="flex flex-col gap-3">
    {write.isError && <Alert><AlertDescription>{errorText(write.error)}</AlertDescription></Alert>}
    {allDates.length > columns && <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs text-muted-foreground" aria-live="polite">{shortDate(dates[0])} – {shortDate(dates[dates.length - 1])}</p>
      <div className="flex gap-1"><Button variant="outline" size="icon" aria-label="Dias anteriores dos hábitos" disabled={first === 0} onClick={() => setLastDate(allDates[first - 1])}><ChevronLeft aria-hidden /></Button><Button variant="outline" size="icon" aria-label="Próximos dias dos hábitos" disabled={end === allDates.length - 1} onClick={() => setLastDate(allDates[Math.min(allDates.length - 1, end + columns)])}><ChevronRight aria-hidden /></Button></div>
    </div>}
    <div ref={matrix} className="habit-matrix"><Table aria-label="Execuções de hábitos por dia"><TableHeader><TableRow className={matrixRow}><TableHead scope="col" className={matrixCell}>Hábito <span className="block text-xs">realizadas/previstas</span></TableHead>{dates.map(d => <TableHead scope="col" key={d} className={matrixCell}><abbr title={fullDate(d)} className="no-underline">{d.slice(8)}</abbr></TableHead>)}</TableRow></TableHeader><TableBody>
      {visible.map(habit => <TableRow key={habit.id} className={matrixRow}><TableHead scope="row" className={matrixCell}><div className="flex flex-col gap-0.5 pr-3 py-0.5"><span className="text-sm font-medium text-foreground">{habit.name}</span><span className="flex items-center gap-2"><span className="text-xs tabular-nums">{habit.completed}/{habit.expected}</span><Progress value={rate(habit.completed, habit.expected) ?? 0} className="h-1.5 w-16" aria-label={`Aderência de ${habit.name}`} /><span className="sr-only">{formatRate(rate(habit.completed, habit.expected))}</span></span></div></TableHead>
        {habit.days.filter(day => visibleDates.has(day.date)).map(day => {
          const label = `${habit.name}, ${fullDate(day.date)}: ${states[day.state]}`;
          const mark = day.state === 'DONE' ? <Check className="size-3" aria-hidden /> : day.state === 'PAUSED' ? <Pause className="size-3" aria-hidden /> : day.state === 'MISSED' ? '−' : day.state === 'PENDING' ? '·' : ' ';
          const active = day.date === today && ['DONE', 'PENDING', 'OPTIONAL'].includes(day.state);
          return <TableCell key={day.date} className={matrixCell}><Tooltip><TooltipTrigger asChild>{active ? <Checkbox className={cn('habit-mark after:hidden', `habit-${day.state}`)} checked={day.state === 'DONE'} aria-label={label} disabled={write.isPending} onCheckedChange={() => write.mutate({ action: 'execution', habit, date: day.date, completed: day.state !== 'DONE' }, { onSuccess: result => { if (result.refreshFailed) toast.warning('Execução salva. Atualize os dados para conferir o resultado.'); } })} />
            : <span className={cn('habit-mark', `habit-${day.state}`)} aria-label={label}>{mark}<span className="sr-only">{states[day.state]}</span></span>}</TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip></TableCell>;
        })}
      </TableRow>)}
    </TableBody></Table></div>
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-muted-foreground">Realizado: marca preenchida · hoje pendente: contorno · não realizado: traço · pausa: barras · não programado ou dia livre: branco</p>{compact && habits.length > visible.length && <Button variant="link" onClick={onManage}>Todos os hábitos · {habits.length}</Button>}</div>
  </div>;
}

function HabitManagerActions({
  habit,
  pending,
  onEdit,
  onPause,
  onArchive,
  onUnarchive,
  onDelete,
}: {
  habit: Habit;
  pending: boolean;
  onEdit: (habit: Habit) => void;
  onPause: (habit: Habit) => void;
  onArchive: (habit: Habit) => void;
  onUnarchive: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
}) {
  return (
    <>
      {habit.archivedOn ? (
        <Button variant="outline" size="sm" disabled={pending} onClick={() => onUnarchive(habit)}>
          <ArchiveRestore aria-hidden data-icon="inline-start" />
          Desarquivar
        </Button>
      ) : (
        <>
          <Button variant="outline" size="sm" disabled={pending} onClick={() => onEdit(habit)}>
            <Pencil aria-hidden data-icon="inline-start" />
            Editar
          </Button>
          <Button variant="outline" size="sm" disabled={pending} onClick={() => onPause(habit)}>
            <Pause aria-hidden data-icon="inline-start" />
            Pausar
          </Button>
          <Button variant="outline" size="sm" disabled={pending} onClick={() => onArchive(habit)}>
            <Archive aria-hidden data-icon="inline-start" />
            Arquivar
          </Button>
        </>
      )}
      <Button
        variant="outline"
        size="sm"
        className="text-destructive hover:text-destructive"
        disabled={pending}
        onClick={() => onDelete(habit)}
      >
        <Trash2 aria-hidden data-icon="inline-start" />
        Excluir
      </Button>
    </>
  );
}

export function HabitManager({ open, onOpenChange, today, opener }: { open: boolean; onOpenChange: (open: boolean) => void; today: string; opener: React.RefObject<HTMLElement> }) {
  const [date, setDate] = useState(today), [editing, setEditing] = useState<Habit | 'new' | null>(null), [pausing, setPausing] = useState<Habit | null>(null), [archiving, setArchiving] = useState<Habit | null>(null), [deleting, setDeleting] = useState<Habit | null>(null);
  const priorToday = useRef(today);
  useEffect(() => { setDate(value => value === priorToday.current ? today : value); priorToday.current = today; }, [today]);
  const data = useHabitStatistics({ startDate: date, endDate: date }, open), write = useHabitWrites();
  async function submit(command: HabitCommand, successMessage = 'Hábito atualizado') {
    const result = await write.mutateAsync(command);
    if (result.refreshFailed) toast.warning('Alteração salva. Não foi possível atualizar a análise.');
    else toast.success(successMessage);
    return result;
  }
  return <>
    <Sheet open={open} onOpenChange={onOpenChange}><SheetContent className="w-full overflow-y-auto sm:max-w-3xl statistics-screen" onCloseAutoFocus={event => { event.preventDefault(); opener.current?.focus(); }}>
      <SheetHeader><SheetTitle>Hábitos</SheetTitle><SheetDescription>Programação, execuções e pausas. Dias não programados não são falhas.</SheetDescription></SheetHeader>
      <div className="mt-6 flex flex-col gap-4"><div className="flex flex-wrap items-end justify-between gap-3"><Field className="w-auto"><FieldLabel htmlFor="habit-record-date">Data de execução</FieldLabel><WorkDatePicker id="habit-record-date" label="Data de execução" value={date} max={today} required onChange={setDate} /></Field><Button onClick={() => setEditing('new')}><Plus aria-hidden data-icon="inline-start" />Novo hábito</Button></div>
        {write.isError && <Alert><AlertDescription>{errorText(write.error)} <Button variant="link" onClick={() => void data.refetch()}>Recarregar</Button></AlertDescription></Alert>}
        <QueryContent query={data} label="hábitos">{value => value.habits.length === 0 ? <AnalysisEmpty title="Seu primeiro hábito" description="Escolha dias fixos ou quantas vezes por semana e comece a registrar suas execuções." action={<Button onClick={() => setEditing('new')}>Cadastrar hábito</Button>} /> : <div className="flex flex-col gap-4">{value.habits.map(habit => {
          const state = habit.days[0]?.state ?? 'OUTSIDE', canExecute = executable.includes(state);
          const schedule = habit.schedules[habit.schedules.length - 1];
          const activeTime = habit.startTime?.slice(0, 5);
          return <div className="flex flex-col gap-2 rounded-md border p-4" key={habit.id}><div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-medium">{habit.name}</h3><p className="text-xs text-muted-foreground">{frequency(schedule)}{activeTime ? <> · <span className="tabular-nums">{activeTime}</span></> : null} · desde {shortDate(habit.startDate)}{habit.archivedOn ? ` · arquivado a partir de ${shortDate(habit.archivedOn)}` : ''}</p></div><span className="text-xs text-muted-foreground">{states[state]}</span></div>
            <div className="flex flex-wrap items-center gap-2">{canExecute && <Button variant={state === 'DONE' ? 'outline' : 'default'} disabled={write.isPending} onClick={() => void submit({ action: 'execution', habit, date, completed: state !== 'DONE' }).catch(() => {})}>{state === 'DONE' ? <RotateCcw aria-hidden data-icon="inline-start" /> : <Check aria-hidden data-icon="inline-start" />}{state === 'DONE' ? 'Desmarcar execução' : 'Registrar execução'}</Button>}
              <HabitManagerActions
                habit={habit}
                pending={write.isPending}
                onEdit={setEditing}
                onPause={setPausing}
                onArchive={setArchiving}
                onUnarchive={target => void submit({ action: 'unarchive', habit: target }, 'Hábito desarquivado').catch(() => {})}
                onDelete={setDeleting}
              />
            </div>{habit.pauses.length > 0 && <p className="text-xs text-muted-foreground">Pausas: {habit.pauses.map(p => `${shortDate(p.startDate)}–${shortDate(p.endDate)}`).join('; ')}</p>}
          </div>;
        })}</div>}</QueryContent>
      </div>
    </SheetContent></Sheet>
    {editing && <HabitEditor habit={editing} today={today} pending={write.isPending} onClose={() => setEditing(null)} onSave={submit} />}
    {pausing && <PauseEditor habit={pausing} today={today} pending={write.isPending} onClose={() => setPausing(null)} onSave={submit} />}
    {archiving && (
      <ConfirmDialog
        open
        onOpenChange={next => { if (!next) setArchiving(null); }}
        title={`Arquivar ${archiving.name}?`}
        objectName={archiving.name}
        confirmLabel="Arquivar hábito"
        confirmDisabled={write.isPending}
        description="As execuções e a programação de hoje serão preservadas. Não haverá novas ocorrências a partir de amanhã."
        onConfirm={async () => { await submit({ action: 'archive', habit: archiving }, 'Hábito arquivado'); }}
      />
    )}
    {deleting && (
      <ConfirmDialog
        open
        onOpenChange={next => { if (!next) setDeleting(null); }}
        title={`Excluir "${deleting.name}" definitivamente?`}
        objectName={deleting.name}
        confirmLabel="Excluir hábito"
        confirmDisabled={write.isPending}
        description={
          <>
            Esta ação é irreversível e apaga todo o histórico de execuções e estatísticas de{' '}
            <strong>{deleting.name}</strong>. Diferente de arquivar (que preserva o histórico), a exclusão remove o
            hábito permanentemente.
          </>
        }
        onConfirm={async () => { await submit({ action: 'delete', habit: deleting }, 'Hábito excluído'); }}
      />
    )}
  </>;
}
function HabitTimeField({ value, onChange, invalid, disabled }: { value: string; onChange: (value: string) => void; invalid: boolean; disabled: boolean }) {
  const normalized = value.trim() ? parseTimeOfDay(value) : null;
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor="habit-start-time">Horário (opcional)</FieldLabel>
      <div className="flex items-center gap-1">
        <div className="relative min-w-0 flex-1">
          <Clock aria-hidden className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            id="habit-start-time"
            type="text"
            inputMode="numeric"
            placeholder="Ex.: 07:00"
            className="pl-9 tabular-nums"
            value={value}
            disabled={disabled}
            aria-invalid={invalid}
            aria-describedby={invalid ? 'habit-start-time-error' : undefined}
            onChange={e => onChange(e.target.value)}
          />
        </div>
        {value && (
          <Button type="button" variant="ghost" size="icon" aria-label="Limpar horário" disabled={disabled} onClick={() => onChange('')}>
            <X aria-hidden />
          </Button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Atalhos de horário">
        <Button type="button" variant={!value.trim() ? 'secondary' : 'outline'} size="sm" className="h-7 px-2 text-xs" disabled={disabled} onClick={() => onChange('')}>
          Sem horário
        </Button>
        {TIME_SHORTCUTS.map(preset => (
          <Button key={preset} type="button" variant={normalized === preset ? 'secondary' : 'outline'} size="sm" className="h-7 px-2 text-xs tabular-nums" disabled={disabled} onClick={() => onChange(preset)}>
            {preset}
          </Button>
        ))}
      </div>
      {invalid ? (
        <FieldError id="habit-start-time-error">Informe um horário válido, como 07:00 ou 19:30.</FieldError>
      ) : (
        <FieldDescription>Quando definido, o hábito entra na faixa correspondente da tela Hoje.</FieldDescription>
      )}
    </Field>
  );
}
// eslint-disable-next-line complexity -- existing score 41; owner: client maintainers.
function HabitEditor({ habit, today, pending, onClose, onSave }: { habit: Habit | 'new'; today: string; pending: boolean; onClose: () => void; onSave: (command: HabitCommand) => Promise<unknown> }) {
  const existing = habit === 'new' ? null : habit;
  const schedule = existing?.schedules.slice(-1)[0];
  const [name, setName] = useState(existing?.name ?? ''), [mode, setMode] = useState(schedule?.weeklyTarget ? 'weekly' : 'fixed');
  const [days, setDays] = useState<string[]>((schedule?.weeklyTarget ? [1, 2, 3, 4, 5, 6, 7] : schedule?.weekdays ?? [1, 2, 3, 4, 5, 6, 7]).map(String)), [target, setTarget] = useState(String(schedule?.weeklyTarget ?? 3));
  const [startTime, setStartTime] = useState((schedule?.startTime ?? '').slice(0, 5));
  const [start, setStart] = useState(today), [end, setEnd] = useState(''), [error, setError] = useState(''), [submitted, setSubmitted] = useState(false);
  const key = useRef(crypto.randomUUID()), payload = useRef('');
  const weekly = mode === 'weekly';
  const parsedTime = startTime.trim() ? parseTimeOfDay(startTime) : null;
  const timeInvalid = startTime.trim().length > 0 && !parsedTime;
  const valid = name.trim().length > 0 && name.trim().length <= 100 && (weekly || days.length > 0) && !timeInvalid && (!!existing || (start >= today && (!end || end >= start)));
  return <Dialog open onOpenChange={next => { if (!next && !pending) onClose(); }}><DialogContent className="max-h-dialog overflow-y-auto"><DialogHeader><DialogTitle>{existing ? 'Editar hábito' : 'Novo hábito'}</DialogTitle><DialogDescription>{existing ? 'Alterações na frequência ou no horário valem a partir de amanhã; o histórico será preservado.' : 'No máximo uma execução por dia. Sem registro de dias anteriores ao cadastro.'}</DialogDescription></DialogHeader>
    <form className="flex flex-col gap-4" onSubmit={async event => {
      event.preventDefault(); setSubmitted(true); setError(''); if (!valid) return;
      const input = { name: name.trim(), weekdays: weekly ? null : days.map(Number), weeklyTarget: weekly ? Number(target) : null, startDate: start, endDate: end || null, startTime: parsedTime ? `${parsedTime}:00` : null };
      if (payload.current && payload.current !== JSON.stringify(input)) key.current = crypto.randomUUID(); payload.current = JSON.stringify(input);
      try { await onSave(existing ? { action: 'update', habit: existing, name: input.name, weekdays: input.weekdays, weeklyTarget: input.weeklyTarget, startTime: input.startTime } : { action: 'create', input, key: key.current }); onClose(); } catch (e) { setError(errorText(e)); }
    }}><FieldGroup><Field data-invalid={submitted && !name.trim()}><FieldLabel htmlFor="habit-name">Nome</FieldLabel><Input id="habit-name" autoFocus value={name} maxLength={100} aria-invalid={submitted && !name.trim()} onChange={e => setName(e.target.value)} /></Field>
      <Field><FieldLabel id="habit-frequency-label">Frequência</FieldLabel><ToggleGroup variant="outline" type="single" value={mode} onValueChange={value => { if (value) setMode(value); }} className="flex-wrap justify-start" aria-labelledby="habit-frequency-label" disabled={pending}><ToggleGroupItem value="fixed">Dias fixos</ToggleGroupItem><ToggleGroupItem value="weekly">Vezes por semana</ToggleGroupItem></ToggleGroup></Field>
      {weekly ? <Field><FieldLabel id="habit-target-label">Vezes por semana</FieldLabel><ToggleGroup variant="outline" type="single" value={target} onValueChange={value => { if (value) setTarget(value); }} className="flex-wrap justify-start" aria-labelledby="habit-target-label" disabled={pending}>{[1, 2, 3, 4, 5, 6, 7].map(n => <ToggleGroupItem key={n} value={String(n)} aria-label={`${n} ${n === 1 ? 'vez' : 'vezes'} por semana`}>{n}x</ToggleGroupItem>)}</ToggleGroup><FieldDescription>Em qualquer dia da semana (segunda a domingo). Um dia só conta como não realizado quando a meta da semana já não pode ser alcançada.</FieldDescription></Field>
      : <Field data-invalid={submitted && days.length === 0}><FieldLabel id="habit-weekdays-label">Dias da semana</FieldLabel><ToggleGroup variant="outline" type="multiple" value={days} onValueChange={setDays} className="flex-wrap justify-start" aria-labelledby="habit-weekdays-label" aria-invalid={submitted && days.length === 0} disabled={pending}>{weekdays.map((label, i) => <ToggleGroupItem key={label} value={String(i + 1)} aria-label={label}>{label.slice(0, 3)}</ToggleGroupItem>)}</ToggleGroup>{submitted && days.length === 0 && <FieldDescription>Escolha pelo menos um dia.</FieldDescription>}</Field>}
      <HabitTimeField value={startTime} onChange={setStartTime} invalid={submitted && timeInvalid} disabled={pending} />
      {!existing && <><Field data-invalid={submitted && start < today}><FieldLabel htmlFor="habit-start">Começar em</FieldLabel><WorkDatePicker id="habit-start" label="Começar em" min={today} value={start} required onChange={setStart} invalid={submitted && start < today} /></Field><Field data-invalid={submitted && !!end && end < start}><FieldLabel htmlFor="habit-end">Terminar em (opcional)</FieldLabel><WorkDatePicker id="habit-end" label="Terminar em" min={start} value={end} onChange={setEnd} invalid={submitted && !!end && end < start} />{submitted && !!end && end < start && <FieldDescription>O término deve ser igual ou posterior ao início.</FieldDescription>}</Field></>}
    </FieldGroup>{error && <Alert><AlertDescription>{error}</AlertDescription></Alert>}<div className="flex justify-end gap-2"><Button type="button" variant="ghost" disabled={pending} onClick={onClose}>Cancelar</Button><Button type="submit" disabled={pending}>{pending ? 'Salvando…' : 'Salvar hábito'}</Button></div></form>
  </DialogContent></Dialog>;
}
function PauseEditor({ habit, today, pending, onClose, onSave }: { habit: Habit; today: string; pending: boolean; onClose: () => void; onSave: (command: HabitCommand) => Promise<unknown> }) {
  const [start, setStart] = useState(habit.startDate > today ? habit.startDate : today), [end, setEnd] = useState(start), [error, setError] = useState('');
  const minStart = habit.startDate > today ? habit.startDate : today;
  const valid = !!start && !!end && start >= minStart && end >= start && (!habit.endDate || end <= habit.endDate);
  return <Dialog open onOpenChange={next => { if (!next && !pending) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Pausar {habit.name}</DialogTitle><DialogDescription>Dias em pausa não entrarão nas ocorrências previstas. A programação retorna após o fim.</DialogDescription></DialogHeader><form className="flex flex-col gap-4" onSubmit={async e => { e.preventDefault(); if (!valid) { setError('Escolha um intervalo de pausa válido dentro da vigência do hábito.'); return; } try { await onSave({ action: 'pause', habit, startDate: start, endDate: end }); onClose(); } catch (e) { setError(errorText(e)); } }}><FieldGroup><Field><FieldLabel htmlFor="pause-start">Início da pausa</FieldLabel><WorkDatePicker id="pause-start" label="Início da pausa" required min={minStart} max={habit.endDate ?? undefined} value={start} onChange={setStart} /></Field><Field><FieldLabel htmlFor="pause-end">Fim da pausa</FieldLabel><WorkDatePicker id="pause-end" label="Fim da pausa" required min={start} max={habit.endDate ?? undefined} value={end} onChange={setEnd} /></Field></FieldGroup>{error && <Alert><AlertDescription>{error}</AlertDescription></Alert>}<div className="flex justify-end gap-2"><Button type="button" variant="ghost" disabled={pending} onClick={onClose}>Cancelar</Button><Button disabled={pending}>{pending ? 'Salvando…' : 'Salvar pausa'}</Button></div></form></DialogContent></Dialog>;
}
