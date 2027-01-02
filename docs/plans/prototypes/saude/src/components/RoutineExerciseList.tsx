import { Reorder } from "framer-motion";
import { shortExerciseName, type ExerciseItem, type PlannedExercise } from "../data/healthFixtures";
import { groupAt, joinGroup, joinTarget, leaveGroup, letterOf } from "../data/setFlow";
import { RoutineBlock, RoutineExerciseRow, SupersetHeader } from "./RoutineExerciseRow";

interface RoutineExerciseListProps {
  title: string;
  items: PlannedExercise[];
  exercises: ExerciseItem[];
  /** Prévia da Fatia 2: progressão, drop set e superset */
  slice2: boolean;
  onItems: (items: PlannedExercise[]) => void;
}

const swapAt = <T,>(list: T[], a: number, b: number) => list.map((entry, i) => (i === a ? list[b] : i === b ? list[a] : entry));

/** Exercícios de uma divisão; o superset é um bloco só, que se move inteiro */
export function RoutineExerciseList({ title, items, exercises, slice2, onItems }: RoutineExerciseListProps) {
  const blocks: { key: string; indexes: number[] }[] = [];
  items.forEach((item, index) => {
    const group = groupAt(items, index);
    if (!group.length) blocks.push({ key: item.id, indexes: [index] });
    else if (group[0] === index) blocks.push({ key: `grupo-${item.group}`, indexes: group });
  });
  const reorder = (next: typeof blocks) => onItems(next.flatMap((block) => block.indexes.map((i) => items[i])));
  const moveBlock = (at: number, direction: -1 | 1) => blocks[at + direction] && reorder(swapAt(blocks, at, at + direction));

  const row = (index: number, lead: React.ReactNode, move: { first: boolean; last: boolean; onMove: (direction: -1 | 1) => void }) => {
    const item = items[index];
    const exercise = exercises.find((ex) => ex.id === item.id);
    if (!exercise) return null;
    const target = joinTarget(items, index);
    return (
      <RoutineExerciseRow
        key={item.id}
        exercise={exercise}
        item={item}
        lead={lead}
        {...move}
        onChange={(patch) => onItems(items.map((entry) => (entry === item ? { ...entry, ...patch } : entry)))}
        onRemove={() => onItems(items.filter((entry) => entry !== item))}
        setup={
          slice2
            ? {
                joinName: target === null ? undefined : shortExerciseName(exercises.find((ex) => ex.id === items[target].id)?.name ?? ""),
                onJoin: () => target !== null && onItems(joinGroup(items, index, target)),
                onLeave: groupAt(items, index).length ? () => onItems(leaveGroup(items, index)) : undefined,
              }
            : undefined
        }
      />
    );
  };

  return (
    <Reorder.Group
      axis="y"
      values={blocks.map((block) => block.key)}
      onReorder={(keys: string[]) => reorder(keys.flatMap((key) => blocks.find((block) => block.key === key) ?? []))}
      aria-label={`Exercícios de ${title}`}
      className="divide-y divide-border/60"
    >
      {blocks.map(({ key, indexes }, at) => {
        const move = { first: at === 0, last: at === blocks.length - 1, onMove: (direction: -1 | 1) => moveBlock(at, direction) };
        return (
          <RoutineBlock key={key} value={key} index={at}>
            {(grip) =>
              indexes.length === 1 ? (
                row(indexes[0], grip, move)
              ) : (
                <section aria-label="Superset" className="pb-1">
                  <SupersetHeader
                    grip={grip}
                    letters={indexes.map((_, i) => letterOf(i)).join(" e ")}
                    {...move}
                    onUndo={() => onItems(items.map((item, i) => (indexes.includes(i) ? { ...item, group: undefined } : item)))}
                  />
                  <div className="ml-2 border-l-2 border-border pl-3">
                    {indexes.map((index, i) =>
                      row(index, <span className="w-4 shrink-0 text-center text-sm font-semibold text-muted-foreground">{letterOf(i)}</span>, {
                        first: i === 0,
                        last: i === indexes.length - 1,
                        onMove: (direction) => onItems(swapAt(items, index, index + direction)),
                      }),
                    )}
                  </div>
                </section>
              )
            }
          </RoutineBlock>
        );
      })}
    </Reorder.Group>
  );
}
