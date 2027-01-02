import type { ReactNode } from 'react';
import { HelpTip, TREND_HELP } from '@/components/health/HelpTip';
import { RingArc } from '@/components/health/RingArc';
import { Button } from '@/components/ui/button';
import { NumberTicker } from '@/components/ui/number-ticker';
import { goalProgress, totalVolume, trainingWeeks, type EvolutionPeriod } from '@/lib/evolution';
import { NO_RECORD, dayAndMonth, formatChange, formatInt, formatKg, formatTrend, missingNote } from '@/lib/health';
import { plural } from '@/lib/workout';
import type { HealthEvolution, HealthProfile } from '@/types/health';

const unit = 'text-xs font-normal text-muted-foreground';

function Tile({ title, corner, children }: { title: ReactNode; corner?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col justify-between gap-2 rounded-lg border border-border bg-card p-3.5 max-md:border-transparent max-md:bg-muted/40">
      <div className="flex min-h-5 items-center justify-between gap-1.5">
        <h2 className="flex min-w-0 items-center gap-0.5 text-xs font-normal text-muted-foreground">{title}</h2>
        {corner && <span className="shrink-0 whitespace-nowrap text-2xs tabular-nums text-muted-foreground">{corner}</span>}
      </div>
      <div>{children}</div>
    </div>
  );
}
const Value = ({ children }: { children: ReactNode }) => <p className="text-xl font-semibold tabular-nums tracking-tight text-foreground">{children}</p>;
const Detail = ({ children }: { children: ReactNode }) => <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">{children}</p>;

function TrendTile({ weight, period }: { weight: HealthEvolution['weight']; period: EvolutionPeriod }) {
  const { latest, changeKg } = weight;
  return (
    <Tile title={<><span className="truncate">Tendência</span><HelpTip term="tendência de peso">{TREND_HELP}</HelpTip></>}>
      <Value>{latest ? <><NumberTicker value={latest.trendKg} from={latest.trendKg - (changeKg ?? 0)} format={formatTrend} /> <span className={unit}>kg</span></> : NO_RECORD}</Value>
      <Detail>{!latest ? 'Registre a primeira pesagem' : changeKg === null ? 'Sem pesagem no início do período' : `${formatChange(changeKg)} kg em ${period}`}</Detail>
    </Tile>
  );
}

function FoodTile({ average }: { average: HealthEvolution['average'] }) {
  const { nutrition, missing, loggedDays, days } = average;
  const partial = missing.includes('PROTEIN');
  return (
    <Tile title={<span className="truncate">Média diária</span>} corner={`${loggedDays}/${days} dias`}>
      <Value>{nutrition ? <><NumberTicker value={nutrition.kcal} /> <span className={unit}>kcal</span></> : NO_RECORD}</Value>
      <Detail>
        {!nutrition ? 'Dias sem registro não contam' : nutrition.proteinG === null ? 'Proteína não informada' : `Proteína ${formatInt(nutrition.proteinG)} g/dia${partial ? ', parcial' : ''}`}
        {partial && <span className="sr-only">. {missingNote(missing)}</span>}
      </Detail>
    </Tile>
  );
}

function VolumeTile({ sessions, endDate }: Pick<HealthEvolution, 'sessions' | 'endDate'>) {
  const span = trainingWeeks(sessions, endDate);
  const weekly = span ? totalVolume(sessions) / span.weeks : 0;
  const inTons = weekly >= 1000;
  return (
    <Tile title={<span className="truncate">Volume médio</span>} corner={span && plural(sessions.length, 'treino', 'treinos')}>
      <Value>{span ? <><NumberTicker value={inTons ? weekly / 1000 : weekly} format={inTons ? formatKg : formatInt} /> <span className={unit}>{inTons ? 't/sem' : 'kg/sem'}</span></> : 'Sem treino'}</Value>
      <Detail>{span ? `Desde ${dayAndMonth(span.since)}` : 'Nenhum concluído no período'}</Detail>
    </Tile>
  );
}

function GoalTile({ profile, latest, onGoals }: { profile: HealthProfile; latest: HealthEvolution['weight']['latest']; onGoals: () => void }) {
  const { profile: physical, plan } = profile;
  if (!physical || !plan) return (
    <Tile title="Meta física"><Button type="button" size="sm" variant="outline" className="max-md:min-h-11" onClick={onGoals}>Definir metas</Button></Tile>
  );
  const target = physical.targetWeightKg;
  const progress = latest && goalProgress(profile, latest.trendKg);
  if (target === null || !progress) return (
    <Tile title="Meta física" corner={target !== null && `${formatKg(target)} kg`}>
      <Value>{target === null ? 'Manter' : NO_RECORD}</Value>
      <Detail>{target === null ? `Plano feito com ${formatKg(plan.weightKg)} kg` : 'Pese para ver o avanço'}</Detail>
    </Tile>
  );
  const { percent, movedKg, missingKg } = progress;
  return (
    <Tile title="Meta física" corner={<span className="font-medium text-foreground">{formatKg(target)} kg</span>}>
      <div className="flex items-center gap-2.5">
        <div className="relative flex size-10 shrink-0 items-center justify-center" role="img" aria-label={`${percent}% do caminho até ${formatKg(target)} kg`}>
          <svg viewBox="0 0 40 40" className="size-full -rotate-90" aria-hidden>
            <circle cx="20" cy="20" r="16" fill="none" strokeWidth="4" className="stroke-primary/15" />
            <RingArc center={20} radius={16} width={4} percent={percent} className="stroke-primary" />
          </svg>
          <span className="pointer-events-none absolute text-2xs font-semibold tabular-nums text-foreground" aria-hidden>{percent}%</span>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold tabular-nums text-foreground">{missingKg === 0 ? 'Meta alcançada' : missingKg < 0.1 ? 'Falta menos de 0,1 kg' : `Faltam ${formatKg(missingKg)} kg`}</p>
          <p className="text-xs tabular-nums text-muted-foreground">{formatChange(movedKg)} kg desde {dayAndMonth(plan.calculatedOn)}</p>
        </div>
      </div>
    </Tile>
  );
}

/** The four numbers of the period. The averages are the ones of the API, over the days that have a record. */
export function EvolutionNumbers({ evolution, period, profile, onGoals }: { evolution: HealthEvolution; period: EvolutionPeriod; profile: HealthProfile; onGoals: () => void }) {
  return (
    <section aria-label="Números do período" data-tour="health-evolution" className="grid grid-cols-2 gap-2.5 md:gap-3.5 desktop:grid-cols-4">
      <TrendTile weight={evolution.weight} period={period} />
      <FoodTile average={evolution.average} />
      <VolumeTile sessions={evolution.sessions} endDate={evolution.endDate} />
      <GoalTile profile={profile} latest={evolution.weight.latest} onGoals={onGoals} />
    </section>
  );
}
