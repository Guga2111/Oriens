import { useId, useState, type ReactNode } from 'react';
import { Check, Search } from 'lucide-react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { ExerciseImage } from '@/components/health/library/ExerciseImage';
import { Input } from '@/components/ui/input';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import type { ProgressEntry } from '@/lib/evolution';
import { MUSCLES } from '@/lib/health';
import { plural } from '@/lib/workout';
import type { MuscleGroup } from '@/types/health';

const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');

/** Chooses among the exercises trained in the period, by muscle. `children` gets what opens it. */
export function ProgressPicker({ entries, chosen, onChoose, children }: {
  entries: ProgressEntry[]; chosen: ProgressEntry; onChoose: (key: string) => void; children: (open: () => void) => ReactNode;
}) {
  const headingId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const returnFocus = useReturnFocus(open);
  const terms = plain(query.trim()).split(/\s+/);
  const found = entries.filter(({ exercise }) => {
    const text = plain(`${exercise.name} ${MUSCLES[exercise.primaryMuscle]}`);
    return terms.every(term => text.includes(term));
  });
  const groups = (Object.keys(MUSCLES) as MuscleGroup[]).map(muscle => ({ muscle, own: found.filter(({ exercise }) => exercise.primaryMuscle === muscle) })).filter(({ own }) => own.length);
  return (
    <>
      {children(() => { setQuery(''); setOpen(true); })}
      <ResponsiveDialog open={open} onOpenChange={setOpen} title="Escolher exercício" description="Os que você treinou neste período." className="sm:max-w-md" contentProps={{ onCloseAutoFocus: returnFocus }}>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar exercício ou músculo" aria-label="Buscar exercício ou músculo" maxLength={100} className="pl-9 max-md:h-11" />
        </div>
        {!groups.length && <p role="status" className="py-6 text-center text-sm text-muted-foreground">Nenhum exercício encontrado.</p>}
        {groups.map(({ muscle, own }) => (
          <section key={muscle} aria-labelledby={`${headingId}-${muscle}`} className="pt-3">
            <h3 id={`${headingId}-${muscle}`} className="mb-1 px-2 text-xs font-medium text-muted-foreground">{MUSCLES[muscle]}</h3>
            {own.map(entry => (
              <SurfaceButton key={entry.key} aria-pressed={entry.key === chosen.key} onClick={() => { onChoose(entry.key); setOpen(false); }}
                className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 hover:bg-accent focus-visible:ring-inset aria-pressed:bg-primary/10 max-md:min-h-11">
                <ExerciseImage exercise={entry.exercise} className="size-9 rounded-lg" />
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm text-foreground">{entry.exercise.name}</span>
                  <span className="block text-2xs text-muted-foreground">{plural(entry.sessions.length, 'treino', 'treinos')}{!entry.hasLoad && ' · sem carga'}</span>
                </span>
                {entry.key === chosen.key && <Check aria-hidden className="size-4 shrink-0 text-primary" />}
              </SurfaceButton>
            ))}
          </section>
        ))}
      </ResponsiveDialog>
    </>
  );
}
