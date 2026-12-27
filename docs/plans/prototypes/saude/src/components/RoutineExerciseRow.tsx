import { useState } from "react";
import { AnimatePresence, motion, Reorder, useDragControls, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowUp, Ellipsis, GripVertical, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ExercisePhoto } from "./ExercisePhoto";
import { cn } from "@/lib/utils";
import { INITIAL_MUSCLES, type ExerciseItem } from "../data/healthFixtures";
import { useViewportModal } from "./ResponsiveModal";
import type { SlotExerciseConfig } from "./RoutineEditorDialog";

const SETS_PRESETS = ["3×8", "3×10", "3×12", "4×6–8", "4×8–10", "4×12"];

interface RoutineExerciseRowProps {
  exercise: ExerciseItem;
  item: SlotExerciseConfig;
  index: number;
  count: number;
  onSets: (sets: string) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

export function RoutineExerciseRow({
  exercise,
  item,
  index,
  count,
  onSets,
  onMove,
  onRemove,
}: RoutineExerciseRowProps) {
  const { isMobile } = useViewportModal();
  const reducedMotion = useReducedMotion();
  const controls = useDragControls();
  const [expanded, setExpanded] = useState(false);
  const presets = SETS_PRESETS.includes(item.sets) ? SETS_PRESETS : [item.sets, ...SETS_PRESETS];
  const label = `Séries e repetições de ${exercise.name}`;

  return (
    <Reorder.Item
      value={item}
      layout="position"
      layoutDependency={index}
      dragListener={false}
      dragControls={controls}
      dragMomentum={false}
      whileDrag={{ zIndex: 1 }}
      className="relative bg-card"
    >
      <div className={cn("flex items-center py-2", isMobile ? "gap-1" : "gap-3")}>
        <span
          aria-hidden
          data-vaul-no-drag
          onPointerDown={(event) => controls.start(event)}
          className={cn(
            "flex shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground active:cursor-grabbing",
            isMobile ? "-ml-2 h-11 w-8" : "h-9 w-5",
          )}
        >
          <GripVertical className="size-4" />
        </span>
        <ExercisePhoto src={exercise.frames[0]} className="size-9 rounded-lg" />
        <div className={cn("min-w-0 flex-1", isMobile && "ml-1.5")}>
          <div className="break-words text-sm font-medium leading-snug">{exercise.name}</div>
          {!isMobile && (
            <div className="text-xs text-muted-foreground">
              {INITIAL_MUSCLES[exercise.primary].name} · {exercise.equip}
            </div>
          )}
        </div>
        <Select value={item.sets} onValueChange={onSets}>
            <SelectTrigger aria-label={label} className={cn("shrink-0 tabular-nums", isMobile ? "h-11 w-auto min-w-20 gap-1 border-0 bg-transparent px-1" : "w-24")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {presets.map((preset) => (
                <SelectItem key={preset} value={preset}>
                  {preset}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Ações de ${exercise.name}`}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className={cn("shrink-0", isMobile && "-mr-2 size-10")}
        >
          <Ellipsis aria-hidden />
        </Button>
      </div>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.15, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div
              role="group"
              aria-label={`Organizar ${exercise.name}`}
              className={cn("flex justify-end gap-1 pb-2", isMobile && "[&>button]:h-10")}
            >
              <Button type="button" variant="ghost" size="sm" disabled={!index} onClick={() => onMove(-1)}>
                <ArrowUp aria-hidden /> Subir
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={index === count - 1}
                onClick={() => onMove(1)}
              >
                <ArrowDown aria-hidden /> Descer
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
                <Trash2 aria-hidden /> Remover
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
}
