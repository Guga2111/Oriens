import { useState } from 'react';
import { DndContext, KeyboardCode, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, Ellipsis, GripVertical, Trash2 } from 'lucide-react';
import { ExerciseImage } from '@/components/health/library/ExerciseImage';
import { Button } from '@/components/ui/button';
import { Collapse } from '@/components/ui/collapse';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { MUSCLES } from '@/lib/health';
import { EQUIPMENT, planOf, refKey, type DraftExercise } from '@/lib/workout';

const PRESETS = [[3, 8, 8], [3, 10, 10], [3, 12, 12], [4, 6, 8], [4, 8, 10], [4, 12, 12]].map(([sets, repsMin, repsMax]) => ({ sets, repsMin, repsMax }));

function Row({ item, index, count, onPlan, onMove, onRemove }: {
  item: DraftExercise; index: number; count: number;
  onPlan: (plan: Omit<DraftExercise, 'exercise'>) => void; onMove: (to: number) => void; onRemove: () => void;
}) {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const { exercise } = item;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: refKey(exercise), transition: reducedMotion ? null : undefined,
  });
  const [open, setOpen] = useState(false);
  const plan = planOf(item);
  const plans = PRESETS.some(preset => planOf(preset) === plan) ? PRESETS : [item, ...PRESETS];
  return (
    <li ref={setNodeRef} data-dragging={isDragging} style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`t-lift relative rounded-lg bg-card ${isDragging ? 'z-20' : ''}`}>
      <div className="flex items-center gap-1 py-2 md:gap-3">
        <Button type="button" variant="ghost" size="icon" ref={setActivatorNodeRef} {...attributes} {...listeners} data-vaul-no-drag aria-label={`Reordenar ${exercise.name}`}
          className="-ml-2 h-11 w-8 min-w-0 shrink-0 cursor-grab touch-none active:cursor-grabbing max-md:min-w-0 md:ml-0 md:h-9 md:w-5">
          <GripVertical aria-hidden />
        </Button>
        <ExerciseImage exercise={exercise} className="size-9 rounded-lg" />
        <div className="ml-1.5 min-w-0 flex-1 md:ml-0">
          <div className="break-words text-sm font-medium leading-snug">{exercise.name}</div>
          <div className="text-xs text-muted-foreground max-md:hidden">{MUSCLES[exercise.primaryMuscle]} · {EQUIPMENT[exercise.equipment]}</div>
        </div>
        <Select value={plan} onValueChange={value => {
          const chosen = plans.find(preset => planOf(preset) === value);
          if (chosen) onPlan({ sets: chosen.sets, repsMin: chosen.repsMin, repsMax: chosen.repsMax });
        }}>
          <SelectTrigger aria-label={`Séries e repetições de ${exercise.name}`}
            className="shrink-0 tabular-nums max-md:h-11 max-md:w-auto max-md:min-w-20 max-md:gap-1 max-md:border-0 max-md:bg-transparent max-md:px-1 md:w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>{plans.map(preset => <SelectItem key={planOf(preset)} value={planOf(preset)}>{planOf(preset)}</SelectItem>)}</SelectContent>
        </Select>
        <Button type="button" variant="ghost" size="icon" aria-label={`Ações de ${exercise.name}`} aria-expanded={open} onClick={() => setOpen(!open)} className="shrink-0 max-md:-mr-2 max-md:size-11">
          <Ellipsis aria-hidden />
        </Button>
      </div>
      <Collapse open={open}>
        <div role="group" aria-label={`Organizar ${exercise.name}`} className="flex justify-end gap-1 pb-2 max-md:[&>button]:h-11">
          <Button type="button" variant="ghost" size="sm" disabled={index === 0} onClick={() => onMove(index - 1)}><ArrowUp aria-hidden />Subir</Button>
          <Button type="button" variant="ghost" size="sm" disabled={index === count - 1} onClick={() => onMove(index + 1)}><ArrowDown aria-hidden />Descer</Button>
          <Button type="button" variant="ghost" size="sm" onClick={onRemove}><Trash2 aria-hidden />Remover</Button>
        </div>
      </Collapse>
    </li>
  );
}

/** The exercises of a workout of the routine, in order. Drag by the handle, with the pointer or Space and the arrows, or use Subir and Descer. */
export function RoutineExerciseList({ title, items, onChange }: { title: string; items: DraftExercise[]; onChange: (items: DraftExercise[]) => void }) {
  const [announcement, setAnnouncement] = useState('');
  const ids = items.map(({ exercise }) => refKey(exercise));
  const nameOf = (id: unknown) => items[ids.indexOf(String(id))]?.exercise.name ?? '';
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: [KeyboardCode.Space], end: [KeyboardCode.Space, KeyboardCode.Enter], cancel: [KeyboardCode.Esc] },
    }),
  );
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= items.length) return;
    onChange(arrayMove(items, from, to));
    setAnnouncement(`${items[from].exercise.name} na posição ${to + 1} de ${items.length}.`);
  };
  return (
    <>
      <p className="sr-only" role="status">{announcement}</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter}
        onDragEnd={({ active, over }) => { if (over) move(ids.indexOf(String(active.id)), ids.indexOf(String(over.id))); }}
        accessibility={{
          screenReaderInstructions: { draggable: 'Pressione espaço para pegar o exercício, use as setas para mudar a posição, espaço para soltar ou Escape para cancelar.' },
          announcements: {
            onDragStart: ({ active }) => `Movendo ${nameOf(active.id)}.`,
            onDragOver: ({ active, over }) => (over ? `${nameOf(active.id)} na posição ${ids.indexOf(String(over.id)) + 1}.` : 'Fora da lista.'),
            onDragEnd: ({ active, over }) => (over ? `${nameOf(active.id)} solto na posição ${ids.indexOf(String(over.id)) + 1}.` : 'Movimento cancelado.'),
            onDragCancel: () => 'Movimento cancelado.',
          },
        }}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ul aria-label={`Exercícios de ${title}`} className="divide-y divide-border/60">
            {items.map((item, index) => (
              <Row key={ids[index]} item={item} index={index} count={items.length}
                onPlan={plan => onChange(items.map(entry => (entry === item ? { ...entry, ...plan } : entry)))}
                onMove={to => move(index, to)}
                onRemove={() => onChange(items.filter(entry => entry !== item))} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </>
  );
}
