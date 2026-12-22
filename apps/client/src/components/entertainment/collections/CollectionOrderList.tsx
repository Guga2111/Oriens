import { useState } from 'react';
import { Link } from 'react-router';
import {
  DndContext, KeyboardCode, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, Ellipsis, X, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { MEDIA_TYPE_LABEL, entryPath, statusLabel } from '@/lib/entertainment';
import { moved } from '@/lib/entertainment-collections';
import { cn } from '@/lib/utils';
import type { LibraryEntry } from '@/types/entertainment';
import { MediaCover } from '../MediaCover';

/** A row's icon button: the tooltip names the action, the accessible name also names the item. */
function RowAction({ icon: Icon, label, title, disabled, onClick }: {
  icon: LucideIcon; label: string; title: string; disabled?: boolean; onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`${label}: ${title}`} disabled={disabled} onClick={onClick}>
          <Icon aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function OrderRow({ entry, index, count, busy, reducedMotion, onMove, onRemove }: {
  entry: LibraryEntry; index: number; count: number; busy: boolean; reducedMotion: boolean;
  onMove: (from: number, to: number) => void; onRemove: (entry: LibraryEntry) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: entry.id, disabled: busy, transition: reducedMotion ? null : undefined,
  });
  const title = entry.item.title;
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('relative grid grid-cols-[1rem_1.5rem_2rem_minmax(0,1fr)_auto] items-center gap-3 max-md:grid-cols-[1.25rem_2rem_minmax(0,1fr)_auto] border-b bg-card px-3 py-1.5 transition-colors duration-[120ms] first:rounded-t-lg last:rounded-b-lg last:border-b-0 hover:bg-muted/50',
        isDragging && 'z-20 shadow-lg')}>
      <Button type="button" variant="ghost" size="icon" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Reordenar ${title}`}
        className="relative z-10 h-7 w-4 min-w-0 cursor-grab max-md:hidden touch-none text-muted-foreground active:cursor-grabbing max-md:min-h-0 max-md:min-w-0">
        <Ellipsis aria-hidden />
      </Button>
      <span className="text-xs tabular-nums text-muted-foreground">{index + 1}</span>
      <MediaCover item={entry.item} thumbnail className="w-8" />
      <div className="min-w-0">
        <Link to={entryPath(entry)}
          className="block text-sm font-medium [overflow-wrap:anywhere] after:absolute after:inset-0 after:z-[1] after:rounded-[inherit] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
          {title}
        </Link>
        <div className="text-xs text-muted-foreground">{MEDIA_TYPE_LABEL[entry.item.type].label}, {statusLabel(entry.status, entry.item.type)}</div>
      </div>
      <div className="relative z-10 flex justify-end gap-0.5">
        <RowAction icon={ArrowUp} label="Subir" title={title} disabled={busy || index === 0} onClick={() => onMove(index, index - 1)} />
        <RowAction icon={ArrowDown} label="Descer" title={title} disabled={busy || index === count - 1} onClick={() => onMove(index, index + 1)} />
        <RowAction icon={X} label="Remover da coleção" title={title} disabled={busy} onClick={() => onRemove(entry)} />
      </div>
    </li>
  );
}

/**
 * The collection's items in its manual order. Drag by the handle (pointer, or Space and the arrows on the keyboard) or
 * use Subir and Descer; each move sends the whole order with the collection version.
 */
export function CollectionOrderList({ items, busy, onReorder, onRemove }: {
  items: LibraryEntry[]; busy: boolean; onReorder: (entryIds: number[]) => void; onRemove: (entry: LibraryEntry) => void;
}) {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [announcement, setAnnouncement] = useState('');
  const ids = items.map(entry => entry.id);
  const titleOf = (id: unknown) => items.find(entry => entry.id === id)?.item.title ?? '';
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: [KeyboardCode.Space], end: [KeyboardCode.Space, KeyboardCode.Enter], cancel: [KeyboardCode.Esc] },
    }),
  );

  function move(from: number, to: number) {
    if (busy || to < 0 || to >= ids.length || from === to) return;
    onReorder(moved(ids, from, to));
    setAnnouncement(`${titleOf(ids[from])} na posição ${to + 1} de ${ids.length}.`);
  }

  function drop({ active, over }: DragEndEvent) {
    if (!over) return;
    move(ids.indexOf(Number(active.id)), ids.indexOf(Number(over.id)));
  }

  return (
    <>
      <p className="sr-only" role="status">{announcement}</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={drop}
        accessibility={{
          screenReaderInstructions: { draggable: 'Pressione espaço para pegar o item, use as setas para mudar a posição, espaço para soltar ou Escape para cancelar.' },
          announcements: {
            onDragStart: ({ active }) => `Movendo ${titleOf(active.id)}.`,
            onDragOver: ({ active, over }) => (over ? `${titleOf(active.id)} na posição ${ids.indexOf(Number(over.id)) + 1}.` : 'Fora da lista.'),
            onDragEnd: ({ active, over }) => (over ? `${titleOf(active.id)} solto na posição ${ids.indexOf(Number(over.id)) + 1}.` : 'Movimento cancelado.'),
            onDragCancel: () => 'Movimento cancelado.',
          },
        }}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ol aria-label="Itens da coleção, na ordem" className="rounded-lg border bg-card">
            {items.map((entry, index) => (
              <OrderRow key={entry.id} entry={entry} index={index} count={items.length} busy={busy} reducedMotion={reducedMotion}
                onMove={move} onRemove={onRemove} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </>
  );
}
