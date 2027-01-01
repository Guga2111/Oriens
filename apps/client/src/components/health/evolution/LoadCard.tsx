import { useState } from 'react';
import { ChevronsUpDown } from 'lucide-react';
import { ListPagination } from '@/components/common/ListPagination';
import { EmptyResult } from '@/components/health/EmptyResult';
import { ExerciseLine, RecordLegend } from '@/components/health/evolution/ExerciseLine';
import { ProgressPicker } from '@/components/health/evolution/ProgressPicker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TableSortHead } from '@/components/ui/table-sort-head';
import { useFlipList } from '@/hooks/useFlipList';
import { dayIn, type ProgressEntry, type ProgressSession } from '@/lib/evolution';
import { formatInt } from '@/lib/health';
import { formatWeight, plural } from '@/lib/workout';
import { CARD } from '@/components/health/evolution/card';

const PAGE_SIZE = 6;
type SortKey = 'date' | 'weightKg' | 'volumeKg';
const kgOf = (kg: number) => (kg === 0 ? '—' : `${formatWeight(kg)} kg`);

/** Every workout of the exercise in numbers, which is also the chart in words. */
function LoadTable({ name, sessions, endDate }: { name: string; sessions: ProgressSession[]; endDate: string }) {
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'date', desc: true });
  const body = useFlipList<HTMLTableSectionElement>(`${sort.key}-${sort.desc}`);
  const totalPages = Math.ceil(sessions.length / PAGE_SIZE);
  const shownPage = Math.min(page, totalPages - 1);
  // They come by date, so equal loads keep the newest first.
  const sorted = [...sessions].reverse().sort((a, b) => {
    const order = sort.key === 'date' ? a.date.localeCompare(b.date) : a[sort.key] - b[sort.key];
    return sort.desc ? -order : order;
  });
  const head = (key: SortKey) => ({
    direction: sort.key === key ? (sort.desc ? 'desc' as const : 'asc' as const) : undefined,
    onSort: () => { setSort({ key, desc: sort.key === key ? !sort.desc : true }); setPage(0); },
  });
  return (
    <>
      <Table aria-label={`Treinos de ${name}`} className="min-w-0 text-xs tabular-nums max-md:[&_th_button]:min-h-11">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableSortHead className="h-8 w-[5.25rem] px-0 pr-3" {...head('date')}>Treino</TableSortHead>
            <TableSortHead className="h-8 w-[5.25rem] px-0 pr-3" {...head('weightKg')}>Carga</TableSortHead>
            <TableSortHead className="h-8 w-[5.5rem] px-0 pr-3" {...head('volumeKg')}>Volume</TableSortHead>
            <TableHead className="h-8 px-0 text-right">Reps por série</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody ref={body}>
          {sorted.slice(shownPage * PAGE_SIZE, (shownPage + 1) * PAGE_SIZE).map(({ sessionId, date, weightKg, volumeKg, sets, isRecord }) => (
            <TableRow key={sessionId} className="hover:bg-transparent">
              <TableHead scope="row" className="h-auto px-0 py-2 font-normal">{dayIn(date, endDate)}</TableHead>
              <TableCell className="px-0 py-2 font-medium">{kgOf(weightKg)}{isRecord && <abbr title="Treino com recorde" className="ml-1 text-2xs font-semibold text-primary no-underline">PR</abbr>}</TableCell>
              <TableCell className="px-0 py-2">{volumeKg === 0 ? '—' : `${formatInt(volumeKg)} kg`}</TableCell>
              <TableCell className="px-0 py-2 text-right">{sets.map(({ reps }) => reps).join(' · ')}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {totalPages > 1 && (
        <div className="border-t border-border/60 pt-2 max-md:[&_button]:size-11 [&_p]:text-xs">
          <ListPagination resources="treinos" pagination={{ page: shownPage, size: PAGE_SIZE, totalPages, totalElements: sessions.length }} onPageChange={setPage} />
        </div>
      )}
    </>
  );
}

function Load({ entries, endDate }: { entries: ProgressEntry[]; endDate: string }) {
  // The most trained one that has a load, which is what this card is about.
  const first = entries.find(({ hasLoad }) => hasLoad) ?? entries[0];
  const [chosenKey, setChosenKey] = useState(first.key);
  const [scrubbed, setScrubbed] = useState<number | null>(null);
  const entry = entries.find(({ key }) => key === chosenKey) ?? first;
  const { hasLoad, exercise } = entry;
  // A workout without load is no drop of it: where there is a load to compare, that one is only in the table.
  const sessions = hasLoad ? entry.loaded : entry.sessions;
  const last = sessions.length - 1;
  const active = Math.min(scrubbed ?? last, last);
  const valueOf = (session: ProgressSession) => (hasLoad ? session.weightKg : session.maxReps);
  const textOf = (value: number) => (hasLoad ? `${formatWeight(value)} kg` : plural(value, 'repetição', 'repetições'));
  const change = valueOf(sessions[last]) - valueOf(sessions[0]);
  const same = hasLoad ? 'Mesma carga' : 'Mesmas repetições';
  return (
    <>
      <ProgressPicker entries={entries} chosen={entry} onChoose={key => { setChosenKey(key); setScrubbed(null); }}>
        {open => (
          <Button type="button" variant="outline" aria-label={`Escolher exercício: ${exercise.name}`} onClick={open} className="h-auto min-h-8 w-full justify-between whitespace-normal text-left font-normal max-md:min-h-11">
            {exercise.name}<ChevronsUpDown aria-hidden className="text-muted-foreground" />
          </Button>
        )}
      </ProgressPicker>
      <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
        <div className="flex items-baseline gap-1.5">
          <strong className="text-2xl font-semibold tracking-tight">{textOf(valueOf(sessions[active]))}</strong>
          <span className="text-xs text-muted-foreground">{hasLoad ? 'maior carga' : 'na melhor série'} · {dayIn(sessions[active].date, endDate)}</span>
        </div>
        {last > 0 && <Badge variant={change > 0 ? 'positive' : 'secondary'}>{change === 0 ? same : `${change > 0 ? '+' : '−'}${textOf(Math.abs(change))}`} desde {dayIn(sessions[0].date, endDate)}</Badge>}
      </div>
      {!hasLoad && <p className="text-xs text-muted-foreground">Exercício sem carga: o gráfico mostra as repetições da melhor série.</p>}
      {hasLoad && sessions.length < entry.sessions.length && <p className="text-xs text-muted-foreground">Os treinos sem carga aparecem só na tabela.</p>}
      <ExerciseLine label={`${hasLoad ? 'Maior carga' : 'Repetições'} de ${exercise.name} em cada treino. Use as setas para mudar.`} sessions={sessions} endDate={endDate} valueOf={valueOf} steps={[1, 2, 2.5, 5, 10, 20, 50]}
        describe={session => textOf(valueOf(session))} active={active} onActive={setScrubbed} className="h-36 md:min-h-36 md:flex-1" />
      <RecordLegend sessions={sessions} />
      <LoadTable key={entry.key} name={exercise.name} sessions={entry.sessions} endDate={endDate} />
    </>
  );
}

/** The heaviest set of each workout of an exercise, with the volume and the reps behind it. */
export function LoadCard({ entries, endDate }: { entries: ProgressEntry[]; endDate: string }) {
  return (
    <section aria-label="Carga por treino" className={CARD}>
      <h2 className="text-sm font-semibold">Carga por treino</h2>
      {entries.length ? <Load entries={entries} endDate={endDate} /> : <EmptyResult title="Nenhum treino neste período" description="Os exercícios dos treinos concluídos aparecem aqui." />}
    </section>
  );
}
