import { useEffect, useRef, useState } from 'react';
import { usePendingWrites, type DayActions } from '@/hooks/useDiet';
import { isPending, mealName, mealOf } from '@/lib/diet';
import type { DietDay, DietItemInput, DietMeal, MealSlot } from '@/types/health';

/** What the dialog shows of something added. `choice` tells which one of the lists it was. */
type AddedItem = { name: string; kcal: number; choice: string };
type Added = AddedItem & { write: string; slot: MealSlot; saved: boolean };
/** What one Desfazer takes back. `offer` is of the day that got the items, which may no longer be the one on screen. */
type Batch = { offer: DayActions['offerUndo']; befores: Map<MealSlot, DietMeal>; after: DietDay; names: string[] };

/**
 * What was added since the dialog opened. Everything goes at once, one item after the other, and a single Desfazer for
 * all of it comes when the dialog is closed and nothing else is on its way.
 */
export function useAdditions(actions: DayActions) {
  const [added, setAdded] = useState<Added[]>([]);
  const [open, setOpen] = useState(false);
  const batch = useRef<Batch | null>(null);
  const writes = useRef(new Set<string>());
  const pending = usePendingWrites();
  const isWaiting = (write: string) => pending.some(one => one.write.key === write && one.state === 'waiting');

  useEffect(() => {
    if (open || !batch.current || pending.some(({ write, state }) => state === 'waiting' && writes.current.has(write.key))) return;
    const { offer, befores, after, names } = batch.current;
    batch.current = null;
    const slots = [...befores.keys()];
    const what = names.length === 1 ? `${names[0]} adicionado` : `${names.length} itens adicionados`;
    const counts = slots.some(slot => isPending(mealOf(after, slot))) ? ' · conta ao marcar' : '';
    offer([...befores.values()], after, `${what} em ${slots.map(mealName).join(' e ')}${counts}`);
  }, [added, open, pending]);

  return {
    /** What is saved or on its way to a meal. What failed does not count. */
    of: (slot: MealSlot) => added.filter(item => item.slot === slot && (item.saved || isWaiting(item.write))),
    add: (slot: MealSlot, input: DietItemInput, item: AddedItem) => {
      const write = actions.add(slot, input, item.name, (after, before) => {
        batch.current ??= { offer: actions.offerUndo, befores: new Map(), after, names: [] };
        if (!batch.current.befores.has(slot)) batch.current.befores.set(slot, before);
        batch.current.names.push(item.name);
        batch.current.after = after;
        setAdded(now => now.map(one => (one.write === write ? { ...one, saved: true } : one)));
      });
      writes.current.add(write);
      setAdded(now => [...now, { ...item, slot, write, saved: false }]);
    },
    start: () => { setAdded([]); setOpen(true); },
    finish: () => setOpen(false),
  };
}
export type Additions = ReturnType<typeof useAdditions>;
