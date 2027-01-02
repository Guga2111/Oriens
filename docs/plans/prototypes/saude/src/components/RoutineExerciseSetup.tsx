import { useId } from "react";
import { Link2, Minus, Plus, Unlink2 } from "lucide-react";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { PlannedExercise } from "../data/healthFixtures";
import { DEFAULT_PROGRESSION, explainProgression, fmtKg, parsePlan, STEP_MAX, STEP_MIN, type Progression } from "../data/progression";
import { MAX_DROPS, type DropPlan } from "../data/setFlow";
import { useViewportModal } from "./ResponsiveModal";

const KINDS = [
  { value: "none", label: "Nenhuma" },
  { value: "linear", label: "Linear" },
  { value: "double", label: "Dupla" },
] as const;

const DROPS = [
  { value: "none", label: "Não" },
  { value: "last", label: "Última série" },
  { value: "all", label: "Todas" },
] as const;

/** O que foi configurado, em uma linha; vazio em uma ficha sem nada da Fatia 2 */
export function setupSummary({ progression, drop }: PlannedExercise) {
  const parts = [];
  if (progression) parts.push(`${progression.kind === "linear" ? "Linear" : "Dupla"} +${fmtKg(progression.stepKg)} kg`);
  if (drop) parts.push(`Drop set ${drop.on === "last" ? "na última" : "em todas"}`);
  return parts.join(" · ");
}

function StepField({ value, onChange }: { value: number; onChange: (kg: number) => void }) {
  const { isMobile } = useViewportModal();
  const size = isMobile ? "size-11" : "size-8";
  const move = (delta: number) => onChange(Math.min(STEP_MAX, Math.max(STEP_MIN, value + delta)));
  return (
    <div role="group" aria-label="Passo de carga" className="flex items-center rounded-lg border border-border">
      <Button type="button" variant="ghost" size="icon" className={size} disabled={value <= STEP_MIN} onClick={() => move(-0.5)} aria-label="Diminuir o passo em 0,5 kg">
        <Minus aria-hidden />
      </Button>
      <span role="status" className="min-w-14 text-center text-sm font-medium tabular-nums">{fmtKg(value)} kg</span>
      <Button type="button" variant="ghost" size="icon" className={size} disabled={value >= STEP_MAX} onClick={() => move(0.5)} aria-label="Aumentar o passo em 0,5 kg">
        <Plus aria-hidden />
      </Button>
    </div>
  );
}

const Line = ({ id, label, children }: { id?: string; label: string; children: React.ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
    <span id={id} className="text-sm">{label}</span>
    {children}
  </div>
);

interface RoutineExerciseSetupProps {
  name: string;
  item: PlannedExercise;
  onChange: (patch: Partial<PlannedExercise>) => void;
  joinName?: string;
  onJoin: () => void;
  /** Só dentro de um superset */
  onLeave?: () => void;
}

/** Progressão, drop set e superset de um exercício da ficha */
export function RoutineExerciseSetup({ name, item, onChange, joinName, onJoin, onLeave }: RoutineExerciseSetupProps) {
  const { isMobile } = useViewportModal();
  const rirId = useId();
  const countId = useId();
  const { progression, drop } = item;
  const segments = cn(isMobile && "[&_button]:h-11");
  const trigger = cn("tabular-nums", isMobile ? "h-11 w-36 max-md:h-11" : "w-36");
  const setProgression = (patch: Partial<Progression>) => onChange({ progression: { ...(progression ?? DEFAULT_PROGRESSION), ...patch } });
  const setDrop = (patch: Partial<DropPlan>) => onChange({ drop: { ...(drop ?? { on: "last", count: 2 }), ...patch } });
  return (
    <div className="mb-3 flex flex-col gap-3 rounded-lg bg-muted/40 p-3">
      <Line label="Progressão">
        <SegmentedControl
          label={`Progressão de ${name}`}
          options={KINDS}
          value={progression?.kind ?? "none"}
          onChange={(kind) => (kind === "none" ? onChange({ progression: undefined }) : setProgression({ kind }))}
          className={segments}
        />
      </Line>
      {progression && (
        <>
          <Line label="Subir a carga em">
            <StepField value={progression.stepKg} onChange={(stepKg) => setProgression({ stepKg })} />
          </Line>
          <Line id={rirId} label="RIR mínimo para subir">
            <Select value={String(progression.minRir)} onValueChange={(value) => setProgression({ minRir: Number(value) })}>
              <SelectTrigger aria-labelledby={rirId} className={trigger}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">Não usar</SelectItem>
                {[1, 2, 3].map((rir) => (
                  <SelectItem key={rir} value={String(rir)}>
                    RIR {rir}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Line>
          <p className="text-xs leading-relaxed text-muted-foreground">{explainProgression(progression, parsePlan(item.sets))}</p>
        </>
      )}
      <div className="border-t border-border/60" />
      <Line label="Drop set">
        <SegmentedControl
          label={`Drop set de ${name}`}
          options={DROPS}
          value={drop?.on ?? "none"}
          onChange={(on) => (on === "none" ? onChange({ drop: undefined }) : setDrop({ on }))}
          className={segments}
        />
      </Line>
      {drop && (
        <Line id={countId} label="Reduções de carga">
          <Select value={String(drop.count)} onValueChange={(value) => setDrop({ count: Number(value) })}>
            <SelectTrigger aria-labelledby={countId} className={trigger}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: MAX_DROPS }, (_, i) => (
                <SelectItem key={i} value={String(i + 1)}>
                  {i + 1} {i ? "reduções" : "redução"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Line>
      )}
      {(joinName || onLeave) && (
        <div className="-mx-1 flex flex-wrap gap-x-1 border-t border-border/60 pt-2">
          {joinName && (
            <Button type="button" variant="ghost" size="sm" className={cn("min-w-0 max-w-full px-1", isMobile && "h-11")} onClick={onJoin}>
              <Link2 aria-hidden />
              <span className="truncate">Superset com {joinName}</span>
            </Button>
          )}
          {onLeave && (
            <Button type="button" variant="ghost" size="sm" className={cn("px-1", isMobile && "h-11")} onClick={onLeave}>
              <Unlink2 aria-hidden />
              Tirar do superset
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
