import { useState, type PointerEvent, type ReactNode } from "react";
import { Reorder, useDragControls, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowUp, Ellipsis, GripVertical, Trash2, Unlink2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ExercisePhoto } from "./ExercisePhoto";
import { Collapse } from "@/components/ui/collapse";
import { cn } from "@/lib/utils";
import { INITIAL_MUSCLES, type ExerciseItem } from "../data/healthFixtures";
import { useViewportModal } from "./ResponsiveModal";
import { RoutineExerciseSetup, setupSummary } from "./RoutineExerciseSetup";
import type { SlotExerciseConfig } from "./RoutineEditorDialog";

const SETS_PRESETS = ["3×8", "3×10", "3×12", "4×6–8", "4×8–10", "4×12"];

/** Alça de arraste: no exercício sozinho ou no superset, que se move inteiro */
function Grip({ onStart }: { onStart: (event: PointerEvent) => void }) {
  const { isMobile } = useViewportModal();
  return (
    <span
      aria-hidden
      data-vaul-no-drag
      onPointerDown={onStart}
      className={cn(
        "flex shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground active:cursor-grabbing",
        isMobile ? "-ml-2 h-11 w-8" : "h-9 w-5",
      )}
    >
      <GripVertical className="size-4" />
    </span>
  );
}

/** Um bloco da lista: muda de lugar arrastando ou pelos botões */
export function RoutineBlock({ value, index, children }: { value: string; index: number; children: (grip: ReactNode) => ReactNode }) {
  const reducedMotion = useReducedMotion();
  const controls = useDragControls();
  const [dragging, setDragging] = useState(false);
  return (
    <Reorder.Item
      value={value}
      layout="position"
      layoutDependency={index}
      dragListener={false}
      dragControls={controls}
      dragMomentum={false}
      whileDrag={{ zIndex: 1 }}
      transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => setDragging(false)}
      className="relative"
    >
      <div data-dragging={dragging} className="t-lift rounded-lg bg-card">
        {children(<Grip onStart={(event) => controls.start(event)} />)}
      </div>
    </Reorder.Item>
  );
}

interface MoveProps {
  first: boolean;
  last: boolean;
  onMove: (direction: -1 | 1) => void;
}

export function SupersetHeader({ grip, letters, first, last, onMove, onUndo }: MoveProps & { grip: ReactNode; letters: string; onUndo: () => void }) {
  const { isMobile } = useViewportModal();
  const size = cn("shrink-0", isMobile && "size-11");
  return (
    <div className="flex items-center pt-1">
      {grip}
      <div className={cn("min-w-0 flex-1", isMobile ? "ml-1.5" : "ml-3")}>
        <div className="text-sm font-semibold">Superset</div>
        <div className="truncate text-xs text-muted-foreground">{letters}, sem descanso entre eles</div>
      </div>
      <Button type="button" variant="ghost" size="icon" className={size} disabled={first} aria-label="Subir superset" onClick={() => onMove(-1)}>
        <ArrowUp aria-hidden />
      </Button>
      <Button type="button" variant="ghost" size="icon" className={size} disabled={last} aria-label="Descer superset" onClick={() => onMove(1)}>
        <ArrowDown aria-hidden />
      </Button>
      <Button type="button" variant="ghost" size="icon" className={cn(size, isMobile && "-mr-2")} aria-label="Desfazer superset" title="Desfazer superset" onClick={onUndo}>
        <Unlink2 aria-hidden />
      </Button>
    </div>
  );
}

interface RoutineExerciseRowProps extends MoveProps {
  exercise: ExerciseItem;
  item: SlotExerciseConfig;
  /** Alça de arraste, ou a letra dentro de um superset */
  lead: ReactNode;
  onChange: (patch: Partial<SlotExerciseConfig>) => void;
  onRemove: () => void;
  /** Prévia da Fatia 2 */
  setup?: { joinName?: string; onJoin: () => void; onLeave?: () => void };
}

export function RoutineExerciseRow({ exercise, item, lead, first, last, onChange, onMove, onRemove, setup }: RoutineExerciseRowProps) {
  const { isMobile } = useViewportModal();
  const [expanded, setExpanded] = useState(false);
  const presets = SETS_PRESETS.includes(item.sets) ? SETS_PRESETS : [item.sets, ...SETS_PRESETS];
  const label = `Séries e repetições de ${exercise.name}`;
  const summary = setup && setupSummary(item);

  return (
    <div>
      <div className={cn("flex items-center py-2", isMobile ? "gap-1" : "gap-3")}>
        {lead}
        <ExercisePhoto src={exercise.frames[0]} className="size-9 rounded-lg" />
        <div className={cn("min-w-0 flex-1", isMobile && "ml-1.5")}>
          <div className="break-words text-sm font-medium leading-snug">{exercise.name}</div>
          {!isMobile && (
            <div className="text-xs text-muted-foreground">
              {INITIAL_MUSCLES[exercise.primary].name} · {exercise.equip}
            </div>
          )}
          {summary && <div className="text-xs tabular-nums text-muted-foreground">{summary}</div>}
        </div>
        <Select value={item.sets} onValueChange={(sets) => onChange({ sets })}>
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
      <Collapse open={expanded}>
        <div role="group" aria-label={`Organizar ${exercise.name}`} className={cn("flex justify-end gap-1 pb-2", isMobile && "[&>button]:h-10")}>
          <Button type="button" variant="ghost" size="sm" disabled={first} onClick={() => onMove(-1)}>
            <ArrowUp aria-hidden /> Subir
          </Button>
          <Button type="button" variant="ghost" size="sm" disabled={last} onClick={() => onMove(1)}>
            <ArrowDown aria-hidden /> Descer
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
            <Trash2 aria-hidden /> Remover
          </Button>
        </div>
        {setup && <RoutineExerciseSetup name={exercise.name} item={item} onChange={onChange} {...setup} />}
      </Collapse>
    </div>
  );
}
