import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Pencil, Trophy } from 'lucide-react';
import { useNavigate } from 'react-router';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { MusclePair } from '@/components/health/body/MusclePair';
import { BAND_STYLE } from '@/components/health/body/figures';
import { ExerciseImage } from '@/components/health/library/ExerciseImage';
import { SetTable } from '@/components/health/live/SetTable';
import { UnsavedNotice } from '@/components/health/live/UnsavedNotice';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapse } from '@/components/ui/collapse';
import { Progress } from '@/components/ui/progress';
import { SuccessCheck } from '@/components/ui/success-check';
import { useRefreshHealth } from '@/hooks/useHealth';
import { useFreshSession, useLeaveReport, useLiveSession, useRecovery } from '@/hooks/useWorkoutSession';
import { MUSCLES, RECOVERY_BANDS, formatInt, hoursToRecover } from '@/lib/health';
import { after } from '@/lib/motion';
import { beatRecord, clock, isWarmup, muscleSets, secondsBetween, setCount, setText, shortName, totalsOf, trainedAt, volumeGain, withPending } from '@/lib/workout';
import { cn } from '@/lib/utils';
import type { MuscleGroup, SessionExercise, WorkoutSession } from '@/types/health';

const HOME = '/health';

/** One touch on the row shows each set. */
function CompletedExercise({ item }: { item: SessionExercise }) {
  const [open, setOpen] = useState(false);
  const { exercise, sets } = item;
  const effective = sets.filter(({ type }) => !isWarmup(type));
  const volume = effective.reduce((sum, set) => sum + (set.weightKg ?? 0) * (set.reps ?? 0), 0);
  return (
    <li>
      <SurfaceButton aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 rounded-md py-2.5">
        <ExerciseImage exercise={exercise} className="size-11 rounded-lg" />
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-medium">{exercise.name}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-muted-foreground">
            <span>{effective.length ? `${setCount(effective.length)} · ${formatInt(volume)} kg` : 'Aquecimento'}</span>
            {sets.some(beatRecord) && <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-now"><Trophy className="!size-3.5" aria-hidden />PR alcançado</span>}
          </span>
        </span>
        <ChevronDown className="t-chevron size-4 shrink-0 text-muted-foreground" aria-hidden />
      </SurfaceButton>
      <Collapse open={open}>
        <ol className="flex flex-col gap-2 pb-3 pl-14 text-xs tabular-nums">
          {sets.map((set, index) => (
            <li key={set.id} className="flex items-center gap-2">
              <span className="text-muted-foreground">{isWarmup(set.type) ? 'Aquecimento' : `Série ${index + 1}`}</span>
              <span>{setText({ weightKg: set.weightKg ?? 0, reps: set.reps ?? 0 })}</span>
              {beatRecord(set) && <span className="font-semibold text-now">PR</span>}
            </li>
          ))}
        </ol>
      </Collapse>
    </li>
  );
}

function Readiness({ muscles, fresh }: { muscles: MuscleGroup[]; fresh: boolean }) {
  const { data, isError, refetch } = useRecovery(true);
  const title = <h2 className="text-sm font-semibold">{fresh ? 'Prontidão após o treino' : 'Prontidão agora'}</h2>;
  if (isError && !data) return <>{title}<p className="mt-3 text-xs text-muted-foreground">Não foi possível carregar a prontidão. <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => void refetch()}>Tentar de novo</Button></p></>;
  const bands = new Map(data?.muscles.map(muscle => [muscle.muscle, muscle]));
  const shown = muscles.flatMap(muscle => bands.get(muscle) ?? []);
  return (
    <>
      {title}
      <div className="mt-3 flex items-center gap-5">
        <div className="flex shrink-0 gap-1">
          <MusclePair className="h-32 md:h-36" fillOf={muscle => { const known = muscles.includes(muscle) && bands.get(muscle); return known ? BAND_STYLE[known.band].fill : undefined; }} />
        </div>
        <ul className="flex min-w-0 flex-1 flex-col gap-2.5">
          {shown.map(muscle => {
            const hours = data ? hoursToRecover(muscle, data.calculatedAt) : 0;
            return (
              <li key={muscle.muscle}>
                <div className="flex justify-between gap-1 text-xs font-medium">{MUSCLES[muscle.muscle]}<span className="tabular-nums">{muscle.recoveryPercent}%</span></div>
                <Progress value={muscle.recoveryPercent} aria-label={`Recuperação de ${MUSCLES[muscle.muscle]}`} className={cn('mt-1 h-1.5 bg-muted', BAND_STYLE[muscle.band].bar)} />
                <div className="mt-1 text-2xs text-muted-foreground">{RECOVERY_BANDS[muscle.band].label}{!!hours && ` · ~${hours} h`}</div>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

/** The sets of a finished workout: they can be corrected or taken out, and nothing else enters. */
function Corrections({ session, exercises }: { session: WorkoutSession; /** As the person sees them, with what is still to be saved. */ exercises: SessionExercise[] }) {
  const { live, pending } = useLiveSession(session.id);
  const [showRir, setShowRir] = useState(false);
  const total = session.exercises.flatMap(({ sets }) => sets).length;
  return (
    <div className="mt-6 flex flex-col gap-6 border-t border-border pt-5">
      <p className="text-xs text-muted-foreground">Corrija ou exclua as séries feitas. Cada mudança é salva na hora.</p>
      {exercises.map((item, index) => (
        <div key={item.id} className="flex flex-col gap-2">
          <h3 className="break-words text-sm font-semibold">{item.exercise.name}</h3>
          <SetTable sessionId={session.id} saved={session.exercises[index]} exercise={item} live={live} pending={pending} showRir={showRir} onRir={() => setShowRir(!showRir)} finished canEmpty={total > 1} />
        </div>
      ))}
    </div>
  );
}

/** What was done in a finished workout, by what is saved: a correction counts only after the API takes it. `planned` is known only right after it ends, as the sets not done are dropped. */
export function WorkoutReport({ session: opened, planned, entering }: { session: WorkoutSession; planned: number | null; /** Comes from the celebration, whose button had the focus. */ entering: boolean }) {
  const navigate = useNavigate();
  const session = useFreshSession(opened);
  const { live, pending } = useLiveSession(session.id);
  const refresh = useRefreshHealth();
  const [editing, setEditing] = useState(false);
  /** The set to take the person to, once the corrections are on screen. */
  const [target, setTarget] = useState<number | null>(null);
  const [leaving, setLeaving] = useState<'saving' | 'asking' | null>(null);
  const main = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (entering) title.current?.focus({ preventScroll: true }); }, [entering]);
  const enter = (order: number) => (entering ? { className: 't-rise', style: after(120 + order * 80) } : {});
  useEffect(() => {
    if (target === null) return;
    main.current?.querySelector<HTMLElement>(`[data-set="${target}"]`)?.focus();
    setTarget(null);
  }, [target]);
  const { exercises } = session;
  const corrected = withPending(session, pending);
  const completed = exercises.filter(({ sets }) => sets.length > 0);
  const totals = totalsOf(exercises);
  const gain = volumeGain(exercises);
  const muscles = muscleSets(exercises).map(({ muscle }) => muscle);
  const name = shortName(session.name);
  const focus = session.name.split(/ [—·] /)[1];
  useLeaveReport(session.id, name);
  const leave = async () => {
    setLeaving('saving');
    const unsaved = await live.saver.flush();
    if (unsaved.length) setLeaving('asking');
    else navigate(HOME);
  };
  const discard = () => {
    pending.forEach((_, id) => live.saver.drop(id));
    // One that lost its answer may have been saved.
    void refresh();
    navigate(HOME);
  };
  const back = <Button type="button" className="max-md:h-11 max-md:w-full" onClick={() => { if (!leaving) void leave(); }}>{leaving === 'saving' ? 'Salvando…' : 'Voltar ao Resumo'}<ArrowRight aria-hidden /></Button>;
  const facts = [
    { label: 'Duração', value: clock(secondsBetween(session.startedAt, session.finishedAt ?? session.startedAt)), of: null },
    { label: 'Séries efetivas', value: String(totals.effectiveSets), of: planned },
  ];
  return (
    <div className="flex h-dvh min-h-0 flex-col bg-card text-card-foreground">
      <header className="flex min-h-app-header shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-1">
        <div className="flex items-center gap-2 text-sm font-semibold"><SuccessCheck className="size-6 rounded-full bg-positive/15 p-1.5 text-positive" />Treino concluído</div>
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="sm" aria-pressed={editing} className="text-muted-foreground max-md:h-11" onClick={() => setEditing(!editing)}><Pencil aria-hidden />{editing ? 'Concluir edição' : 'Editar sessão'}</Button>
        </div>
      </header>
      <div className="mx-auto w-full max-w-4xl shrink-0 px-4 pt-3 empty:hidden md:px-8">
        <UnsavedNotice exercises={corrected} pending={pending} onRetry={() => void live.saver.flush()} onShow={(_, set) => { setEditing(true); setTarget(set); }} />
      </div>
      <main ref={main} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl px-4 py-4 md:px-8 md:py-10">
          <div {...enter(0)}>
            <div className="md:flex md:items-end md:justify-between md:gap-10">
              <div className="min-w-0">
                <h1 ref={title} tabIndex={-1} className="break-words text-base font-semibold focus:outline-none">{name}{focus && <span className="font-normal text-muted-foreground"> · {focus}</span>}</h1>
                {planned === null && <p className="mt-0.5 text-xs text-muted-foreground">{trainedAt(session.startedAt)}</p>}
                <p className="mt-5 text-5xl font-semibold leading-none tabular-nums tracking-tight md:mt-6 md:text-6xl">{formatInt(totals.volumeKg)}<span className="ml-1.5 text-xl font-medium tracking-normal text-muted-foreground">kg</span></p>
                <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                  <span>Volume total</span>
                  {gain !== null && <>
                    <Badge variant={gain > 0 ? 'positive' : 'secondary'} className="tabular-nums">{gain > 0 && '+'}{formatInt(gain)} kg</Badge>
                    <span className="text-xs">vs. mesmas séries da última vez</span>
                  </>}
                </div>
              </div>
              <dl className="grid shrink-0 grid-cols-2 divide-x divide-border max-md:mt-5 max-md:border-t max-md:border-border max-md:pt-4">
                {facts.map(({ label, value, of }) => (
                  <div key={label} className="pl-4 first:pl-0 md:px-8 md:last:pr-0">
                    <dt className="whitespace-nowrap text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-1 text-xl font-semibold tabular-nums tracking-tight">{value}{of !== null && <span className="text-sm font-medium text-muted-foreground"> de {of}</span>}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
          {editing ? <Corrections session={session} exercises={corrected} /> : (
            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 md:mt-6 md:grid md:grid-cols-2 md:gap-10 md:pt-5">
              <section {...enter(1)}>
                <h2 className="text-sm font-semibold">Exercícios realizados</h2>
                <ul className="mt-1 divide-y divide-border">{completed.map(item => <CompletedExercise key={item.id} item={item} />)}</ul>
              </section>
              {muscles.length > 0 && <section {...enter(2)}><div className="max-md:border-t max-md:border-border max-md:pt-4"><Readiness muscles={muscles} fresh={planned !== null} /></div></section>}
            </div>
          )}
          <div className="mt-6 flex justify-end border-t border-border pt-5 max-md:hidden">{back}</div>
        </div>
      </main>
      <footer className="shrink-0 border-t border-border px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">{back}</footer>
      <ConfirmDialog open={leaving === 'asking'} onOpenChange={open => setLeaving(open ? 'asking' : null)} title="Sair sem salvar?" objectName={name} confirmLabel="Descartar e sair"
        description="Há correções que não foram salvas. Se sair agora, o que você digitou nelas é descartado." onConfirm={discard} />
    </div>
  );
}
