import { useState } from 'react';
import { Trophy } from 'lucide-react';
import { EmptyResult } from '@/components/health/EmptyResult';
import { HelpTip } from '@/components/health/HelpTip';
import { ExerciseLine, RecordLegend } from '@/components/health/evolution/ExerciseLine';
import { ProgressPicker } from '@/components/health/evolution/ProgressPicker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SlidingIndicator } from '@/components/ui/sliding-indicator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { dayIn, type ProgressEntry } from '@/lib/evolution';
import { formatKg, formatTyped } from '@/lib/health';
import { formatWeight, plural } from '@/lib/workout';
import type { RecordPoint } from '@/types/health';
import { CARD } from '@/components/health/evolution/card';

/** The most trained ones are one touch away; the picker has them all. */
const CHIPS = 4;
const SHOWN_RECORDS = 3;
const signed = (value: number, text: string) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${text}`;

function RecordList({ records, endDate }: { records: RecordPoint[]; endDate: string }) {
  const newest = [...records].reverse().slice(0, SHOWN_RECORDS);
  if (!newest.length) return <p className="text-xs text-muted-foreground">Nenhum recorde deste exercício no período.</p>;
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-xs font-medium text-muted-foreground">{plural(records.length, 'recorde', 'recordes')} no período{records.length > SHOWN_RECORDS && ', os mais novos'}</h3>
      <ul className="flex flex-col gap-1 text-xs tabular-nums text-foreground">
        {newest.map(({ date, sessionId, record }, index) => (
          <li key={`${sessionId}-${index}`} className="flex items-start gap-1.5">
            <Trophy className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
            <span><strong className="font-medium">{formatWeight(record.weightKg)} kg × {record.reps}</strong>, {record.record.type === 'WEIGHT' ? 'maior carga' : `maior 1RM, ${formatTyped(record.record.valueKg)} kg`} · {dayIn(date, endDate)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Figure({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="px-3 first:pl-0 last:pr-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`mt-0.5 text-sm font-semibold tabular-nums ${className ?? 'text-foreground'}`}>{value}</dd>
    </div>
  );
}

function Strength({ entries, endDate }: { entries: ProgressEntry[]; endDate: string }) {
  const [chosenKey, setChosenKey] = useState(entries[0].key);
  const [scrubbed, setScrubbed] = useState<number | null>(null);
  const entry = entries.find(({ key }) => key === chosenKey) ?? entries[0];
  const { loaded: sessions, best, records } = entry;
  const without = entry.sessions.length - sessions.length;
  const last = sessions.length - 1;
  const active = Math.min(scrubbed ?? last, last);
  const first = sessions[0].estimatedOneRepMaxKg;
  const latest = sessions[last].estimatedOneRepMaxKg;
  const gain = latest - first;
  const top = entries.slice(0, CHIPS);
  const chips = top.includes(entry) ? top : [entry, ...top.slice(0, CHIPS - 1)];
  const choose = (key: string) => { setChosenKey(key); setScrubbed(null); };

  return (
    <>
      <div className="flex items-center gap-1">
        <ToggleGroup type="single" value={entry.key} onValueChange={key => { if (key) choose(key); }} aria-label="Escolher exercício" className="relative min-w-0 flex-1 justify-start gap-1.5 overflow-x-auto p-0.5">
          <SlidingIndicator className="rounded-lg bg-secondary" />
          {chips.map(({ key, exercise }) => (
            <ToggleGroupItem key={key} value={key} className="h-9 max-w-48 shrink-0 text-xs font-normal text-muted-foreground hover:text-foreground max-md:h-11 data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:hover:bg-secondary data-[state=on]:hover:text-foreground">
              <span className="truncate">{exercise.name}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {entries.length > CHIPS && (
          <ProgressPicker entries={entries} chosen={entry} onChoose={choose}>
            {open => <Button type="button" size="sm" variant="ghost" className="shrink-0 max-md:min-h-11" aria-label="Ver todos os exercícios" onClick={open}>Todos</Button>}
          </ProgressPicker>
        )}
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 tabular-nums">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-semibold tracking-tight text-foreground">{formatKg(sessions[active].estimatedOneRepMaxKg)} kg</span>
          <span className="text-xs text-muted-foreground">1RM est. · {dayIn(sessions[active].date, endDate)}</span>
        </div>
        {last > 0 && <Badge variant={gain > 0 ? 'positive' : 'secondary'} className="tabular-nums">{signed(gain, formatKg(Math.abs((gain / first) * 100)))}% desde {dayIn(sessions[0].date, endDate)}</Badge>}
      </div>
      <ExerciseLine label={`1RM estimado de ${entry.exercise.name} em cada treino. Use as setas para mudar.`} sessions={sessions} endDate={endDate} valueOf={session => session.estimatedOneRepMaxKg} steps={[1, 2, 2.5, 5, 10, 20, 50]}
        describe={session => `${formatKg(session.estimatedOneRepMaxKg)} kg de 1RM estimado`} active={active} onActive={setScrubbed} className="h-[210px]" />
      <dl className="grid grid-cols-3 divide-x divide-border/70 border-t border-border/70 pt-3">
        <Figure label={`Início (${dayIn(sessions[0].date, endDate)})`} value={`${formatKg(first)} kg`} />
        <Figure label={`Atual (${dayIn(sessions[last].date, endDate)})`} value={`${formatKg(latest)} kg`} />
        <Figure label="Variação" value={last > 0 ? `${signed(gain, formatKg(Math.abs(gain)))} kg` : '—'} className={gain > 0 ? 'text-positive' : undefined} />
      </dl>
      <div className="flex flex-col gap-2 border-t border-border/70 pt-3">
        {best && <p className="text-xs text-muted-foreground">Melhor de sempre: <strong className="font-medium tabular-nums text-foreground">{formatWeight(best.weightKg)} kg</strong> de carga e <strong className="font-medium tabular-nums text-foreground">{formatTyped(best.estimatedOneRepMaxKg)} kg</strong> de 1RM</p>}
        <RecordList records={records} endDate={endDate} />
        <RecordLegend sessions={sessions} />
        {without > 0 && <p className="text-xs text-muted-foreground">{without === 1 ? 'Um treino sem carga não tem 1RM e ficou de fora.' : `${without} treinos sem carga não têm 1RM e ficaram de fora.`}</p>}
      </div>
    </>
  );
}

/** The estimated 1RM of an exercise and its records. The ones without load have none, and stay in the other card. */
export function StrengthCard({ entries, endDate }: { entries: ProgressEntry[]; endDate: string }) {
  const loaded = entries.filter(({ hasLoad }) => hasLoad);
  const without = entries.length - loaded.length;
  return (
    <section aria-label="Força por exercício" className={CARD}>
      <div className="flex items-center gap-0.5">
        <h2 className="text-sm font-semibold text-foreground">Força por exercício (1RM)</h2>
        <HelpTip term="1RM">1RM é a carga que você levantaria uma única vez. Aqui ela é uma estimativa, feita da carga e das repetições de cada série.</HelpTip>
      </div>
      {loaded.length ? <Strength entries={loaded} endDate={endDate} /> : <EmptyResult title="Sem séries com carga neste período" description="O 1RM aparece depois de um treino concluído com carga." />}
      {without > 0 && <p className="text-xs text-muted-foreground">{without === 1 ? 'Um exercício sem carga não tem 1RM e está' : `${without} exercícios sem carga não têm 1RM e estão`} em “Carga por treino”, com as repetições.</p>}
    </section>
  );
}
