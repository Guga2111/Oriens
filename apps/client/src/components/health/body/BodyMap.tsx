import { useState, type KeyboardEvent } from 'react';
import { BODY_BACK } from '@/components/health/body/body-back';
import { BODY_FRONT } from '@/components/health/body/body-front';
import { groupOutline } from '@/components/health/body/outline';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { MUSCLES, RECOVERY_BANDS, dayAndMonth, hoursToRecover } from '@/lib/health';
import { productNow } from '@/lib/product-time';
import { cn } from '@/lib/utils';
import type { MuscleGroup, MuscleRecovery, Recovery, RecoveryBand } from '@/types/health';

const FIGURES = [
  { id: 'front', label: 'Frente', name: 'Músculos de frente', viewBox: '40 70 644 1310', ...groupOutline(BODY_FRONT) },
  { id: 'back', label: 'Costas', name: 'Músculos de costas', viewBox: '764 70 644 1310', ...groupOutline(BODY_BACK) },
];
/** A muscle drawn on both figures is one stop of the keyboard, on the first of them. */
const FIRST_FIGURE = new Map(FIGURES.flatMap(({ id, muscles }) => muscles.map(({ muscle }) => [muscle, id] as const)).reverse());
/** The bands from the most to the least tired, in the colours of the design; the text always says which one it is. */
const BAND_STYLE: Record<RecoveryBand, { fill: string; solid: string; bar: string }> = {
  FATIGUED: { fill: 'fill-primary', solid: 'bg-primary', bar: '[&>*]:bg-primary' },
  RECOVERING: { fill: 'fill-now/65', solid: 'bg-now', bar: '[&>*]:bg-now' },
  READY: { fill: 'fill-positive/25', solid: 'bg-positive', bar: '[&>*]:bg-positive' },
};

const describe = ({ muscle, recoveryPercent, band }: MuscleRecovery) =>
  `${MUSCLES[muscle]}: ${recoveryPercent}% recuperado, ${RECOVERY_BANDS[band].label.toLowerCase()}`;

function BodyFigure({ figure, byMuscle, selected, hovered, onHover, onSelect }: {
  figure: typeof FIGURES[number];
  byMuscle: Map<MuscleGroup, MuscleRecovery>;
  selected: MuscleGroup;
  hovered: MuscleGroup | null;
  onHover: (muscle: MuscleGroup | null) => void;
  onSelect: (muscle: MuscleGroup) => void;
}) {
  const press = (event: KeyboardEvent, muscle: MuscleGroup) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onSelect(muscle);
  };
  return (
    <figure className="flex flex-1 flex-col items-center gap-1.5">
      <svg viewBox={figure.viewBox} role="group" aria-label={figure.name} className="h-auto max-h-[290px] w-full max-w-[164px] select-none overflow-visible">
        <g className="pointer-events-none fill-input stroke-card" strokeWidth={3.5} strokeLinejoin="round">
          {figure.neutral.map(path => <path key={path} d={path} />)}
        </g>
        {figure.muscles.map(({ muscle, paths }) => {
          const recovery = byMuscle.get(muscle);
          if (!recovery) return null;
          const stop = FIRST_FIGURE.get(muscle) === figure.id;
          return (
            <g
              key={muscle}
              {...(stop ? { role: 'button', tabIndex: 0, 'aria-label': describe(recovery), 'aria-pressed': selected === muscle } : { 'aria-hidden': true })}
              data-muscle={muscle}
              onClick={() => onSelect(muscle)}
              onPointerEnter={event => event.pointerType === 'mouse' && onHover(muscle)}
              onPointerLeave={() => onHover(null)}
              onKeyDown={event => press(event, muscle)}
              strokeLinejoin="round"
              className={cn(
                'cursor-pointer outline-none stroke-card [stroke-width:3.5] focus-visible:stroke-ring focus-visible:[stroke-width:18]',
                BAND_STYLE[recovery.band].fill,
                hovered === muscle && 'stroke-primary [stroke-width:5.5]',
                selected === muscle && 'stroke-foreground [stroke-width:7]',
              )}
            >
              {paths.map(path => <path key={path} d={path} />)}
            </g>
          );
        })}
      </svg>
      <figcaption className="text-2xs font-medium text-muted-foreground">{figure.label}</figcaption>
    </figure>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-2 first:pl-0 last:pr-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function MuscleDetail({ muscle, calculatedAt }: { muscle: MuscleRecovery; calculatedAt: string }) {
  const { session, band, recoveryPercent } = muscle;
  const hours = hoursToRecover(muscle, calculatedAt);
  return (
    <div className="flex flex-col gap-3 border-t border-border pt-3.5">
      <div role="status" className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{MUSCLES[muscle.muscle]}</h3>
          <p className="break-words text-xs text-muted-foreground">
            {session ? `${session.sessionName}, ${dayAndMonth(productNow(new Date(session.trainedAt)).date)}` : 'Sem treino recente'}
          </p>
        </div>
        <Badge className={cn('pointer-events-none tabular-nums', BAND_STYLE[band].solid)}>
          {RECOVERY_BANDS[band].label} · {recoveryPercent}%
        </Badge>
      </div>
      <Progress value={recoveryPercent} aria-label={`Recuperação de ${MUSCLES[muscle.muscle]}`} className={cn('h-2 bg-muted', BAND_STYLE[band].bar)} />
      {session && (
        <dl className="grid grid-cols-3 divide-x divide-border text-xs">
          <Fact label="Séries da sessão" value={session.equivalentSets.toLocaleString('pt-BR')} />
          <Fact label="Descanso total" value={`${session.windowHours.toLocaleString('pt-BR')} h`} />
          <Fact label="100% em" value={hours === 0 ? 'Agora' : `~${hours} h`} />
        </dl>
      )}
    </div>
  );
}

/** How recovered each muscle is, on the body and in the list below it. Both are reached by keyboard and say it in words. */
export function BodyMap({ recovery }: { recovery: Recovery }) {
  const { muscles, calculatedAt } = recovery;
  const [selected, setSelected] = useState<MuscleGroup>(
    () => muscles.reduce((least, muscle) => (muscle.recoveryPercent < least.recoveryPercent ? muscle : least)).muscle,
  );
  const [hovered, setHovered] = useState<MuscleGroup | null>(null);
  const byMuscle = new Map(muscles.map(muscle => [muscle.muscle, muscle]));
  const shown = byMuscle.get(hovered ?? selected);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex w-full items-start justify-center gap-3 py-1">
        {FIGURES.map(figure => (
          <BodyFigure key={figure.id} figure={figure} byMuscle={byMuscle} selected={selected} hovered={hovered} onHover={setHovered} onSelect={setSelected} />
        ))}
      </div>
      <ul aria-label="Faixas de recuperação" className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {(Object.keys(RECOVERY_BANDS) as RecoveryBand[]).map(band => (
          <li key={band} className="flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2.5 rounded-[3px]', BAND_STYLE[band].solid)} />
            {RECOVERY_BANDS[band].label} ({RECOVERY_BANDS[band].range})
          </li>
        ))}
      </ul>
      {shown && <MuscleDetail muscle={shown} calculatedAt={calculatedAt} />}
      <div role="group" aria-label="Escolher músculo" className="relative flex gap-1.5 max-md:-mx-1 max-md:overflow-x-auto max-md:p-1 md:flex-wrap">
        {muscles.map(muscle => (
          <Button
            key={muscle.muscle}
            type="button"
            size="sm"
            variant={selected === muscle.muscle ? 'secondary' : 'ghost'}
            aria-pressed={selected === muscle.muscle}
            onClick={() => setSelected(muscle.muscle)}
            className={cn('h-8 shrink-0 gap-1.5', selected !== muscle.muscle && 'font-normal')}
          >
            <span aria-hidden className={cn('size-2 rounded-full', BAND_STYLE[muscle.band].solid)} />
            {MUSCLES[muscle.muscle]}{' '}
            <span className="tabular-nums text-muted-foreground">{muscle.recoveryPercent}%</span>
            <span className="sr-only">, {RECOVERY_BANDS[muscle.band].label.toLowerCase()}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}
