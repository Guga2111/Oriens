import { useState } from 'react';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { ExerciseImage } from '@/components/health/library/ExerciseImage';
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table';
import { TableSortHead } from '@/components/ui/table-sort-head';
import { useFlipList } from '@/hooks/useFlipList';
import { MUSCLES } from '@/lib/health';
import { EQUIPMENT, recordText, refKey, type ExerciseRecord } from '@/lib/workout';
import type { Exercise } from '@/types/health';

export interface ExerciseResultsProps {
  label: string;
  exercises: Exercise[];
  records: ReadonlyMap<string, ExerciseRecord>;
  onOpen: (exercise: Exercise) => void;
}

/** Picture, name and support. The button covers the whole row. */
function Identity({ exercise, detail, onOpen }: { exercise: Exercise; detail?: string; onOpen: (exercise: Exercise) => void }) {
  return (
    <div className="flex min-w-0 items-center gap-3 py-1 text-sm">
      <ExerciseImage exercise={exercise} className="size-10 rounded-md" />
      <div className="min-w-0">
        <SurfaceButton onClick={() => onOpen(exercise)}
          className="break-words font-medium after:absolute after:inset-0 focus-visible:ring-0 focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring active:transform-none max-md:min-h-0">
          {exercise.name}
        </SurfaceButton>
        {detail && <span className="block text-xs text-muted-foreground">{detail}</span>}
      </div>
    </div>
  );
}

type Column = { key: string; label: string; width?: string; desc?: boolean; value: (exercise: Exercise, record?: ExerciseRecord) => string | number };
const COLUMNS: Column[] = [
  { key: 'name', label: 'Exercício', value: exercise => exercise.name },
  { key: 'muscle', label: 'Músculo', width: 'w-28', value: exercise => MUSCLES[exercise.primaryMuscle] },
  { key: 'equipment', label: 'Equipamento', width: 'w-32', value: exercise => EQUIPMENT[exercise.equipment] },
  { key: 'best', label: 'Melhor série', width: 'w-28', desc: true, value: (_, record) => record?.weightKg ?? -1 },
];
export type Sort = { key: string; desc: boolean } | null;

/** Desktop: a table that any column sorts. Without one chosen, it follows the order of the library. */
export function ExerciseTable({ label, exercises, records, onOpen, sort, onSort }: ExerciseResultsProps & { sort: Sort; onSort: (sort: Sort) => void }) {
  const column = COLUMNS.find(({ key }) => key === sort?.key);
  const valueOf = (exercise: Exercise) => column!.value(exercise, records.get(refKey(exercise)));
  const rows = column ? [...exercises].sort((a, b) => {
    const [x, y] = [valueOf(a), valueOf(b)];
    const order = typeof x === 'number' ? x - Number(y) : x.localeCompare(String(y), 'pt-BR');
    return sort!.desc ? -order : order;
  }) : exercises;
  const body = useFlipList<HTMLTableSectionElement>(sort ? `${sort.key}-${sort.desc}` : '');
  return (
    <div className="rounded-lg border bg-card">
      <Table aria-label={label} className="table-fixed [&_td:not(:last-child)]:border-r [&_td]:px-3 [&_td]:py-1 [&_th:not(:last-child)]:border-r [&_th]:h-11 [&_th]:px-3 [&_th]:text-xs [&_thead]:bg-muted/50">
        <TableHeader>
          <TableRow>
            {COLUMNS.map(({ key, label: title, width, desc = false }) => {
              const active = sort?.key === key;
              return (
                <TableSortHead key={key} className={width} direction={active ? (sort.desc ? 'desc' : 'asc') : undefined} onSort={() => onSort({ key, desc: active ? !sort.desc : desc })}>
                  {title}
                </TableSortHead>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody ref={body}>
          {rows.map(exercise => {
            const record = records.get(refKey(exercise));
            return (
              <TableRow key={refKey(exercise)} className="relative">
                <TableCell>
                  <Identity exercise={exercise} onOpen={onOpen} detail={exercise.secondaryMuscles.length ? `Também ${exercise.secondaryMuscles.map(muscle => MUSCLES[muscle]).join(', ')}` : undefined} />
                </TableCell>
                <TableCell>{MUSCLES[exercise.primaryMuscle]}</TableCell>
                <TableCell>{EQUIPMENT[exercise.equipment]}</TableCell>
                <TableCell className="tabular-nums">{record ? recordText(record) : '—'}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

export function ExerciseList({ label, exercises, records, onOpen }: ExerciseResultsProps) {
  return (
    <ul aria-label={label} className="divide-y rounded-lg border bg-card">
      {exercises.map(exercise => {
        const record = records.get(refKey(exercise));
        return (
          <li key={refKey(exercise)} className="relative flex items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <Identity exercise={exercise} onOpen={onOpen} detail={`${MUSCLES[exercise.primaryMuscle]}, ${EQUIPMENT[exercise.equipment].toLowerCase()}`} />
            </div>
            {record && <span className="shrink-0 text-xs tabular-nums text-muted-foreground"><span className="sr-only">Melhor série: </span>{recordText(record)}</span>}
          </li>
        );
      })}
    </ul>
  );
}
