import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Timer,
  Trash2,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonSurface } from "./ButtonSurface";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { calc1RM, fmt1, shortExerciseName } from "../data/healthFixtures";
import { parsePrevious } from "../data/workout";
import type { LiveSet } from "../views/LiveWorkoutView";
import { HelpTip } from "./HelpTip";

const MotionButton = motion.create(Button);
const KG_MAX = 999;
const REPS_MAX = 100;

const RIR_OPTIONS = ["0", "1", "2", "3", "4", "5"] as const;
const KIND_LABEL: Record<LiveSet["kind"], string> = {
  W: "aquecimento",
  T: "trabalho",
  F: "até a falha",
};

const RIR_CUE: Record<string, string> = {
  "0": "Até a falha técnica",
  "1": "Faria mais 1 rep",
  "2": "Faria mais 2 reps",
  "3": "Faria 3 reps ou mais",
  "4": "Confortável, sobraram 4",
  "5": "Leve, sobraram 5+",
};

/**
 * Campo numérico que só grava valores válidos. Apagar o conteúdo não zera a série:
 * o último valor fica visível como placeholder e volta ao sair do campo. Um valor fora do
 * intervalo restaura o que havia antes da edição e avisa por `onReject`.
 */
function SetNumberInput({
  value,
  min,
  max,
  integer = false,
  onCommit,
  onReject,
  onFocus,
  ...props
}: {
  value: number;
  min: number;
  max: number;
  integer?: boolean;
  onCommit: (v: number) => void;
  onReject: (kept: number) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "min" | "max">) {
  const [draft, setDraft] = useState<string | null>(null);
  const valueOnFocusRef = useRef(value);
  const isValid = (text: string) => {
    const n = Number(text);
    return text.trim() !== "" && Number.isFinite(n) && n >= min && n <= max && (!integer || Number.isInteger(n));
  };

  return (
    <Input
      {...props}
      type="number"
      inputMode={integer ? "numeric" : "decimal"}
      min={min}
      max={max}
      placeholder={String(value).replace(".", ",")}
      value={draft ?? value}
      aria-invalid={draft !== null && !isValid(draft)}
      onChange={(e) => {
        setDraft(e.target.value);
        if (isValid(e.target.value)) {
          onCommit(Number(e.target.value));
          return;
        }
        // Sem isto, digitar "1000" deixaria gravado o "100" intermediário
        onCommit(valueOnFocusRef.current);
        if (e.target.value.trim() !== "") onReject(valueOnFocusRef.current);
      }}
      onFocus={(e) => {
        valueOnFocusRef.current = value;
        onFocus?.(e);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

interface WorkoutSetTableProps {
  exerciseId: string;
  sets: LiveSet[];
  bestRm1: number;
  showRir: boolean;
  onToggleRir: () => void;
  isMobile: boolean;
  canPrev: boolean;
  canNext: boolean;
  nextExerciseName?: string;
  onUpdateSet: (setIdx: number, patch: Partial<LiveSet>) => void;
  onToggleDone: (setIdx: number) => void;
  /** Ausente enquanto já existe um descanso correndo */
  onStartRest?: () => void;
  onCycleKind: (setIdx: number) => void;
  onAddSet: () => void;
  onRemoveSet: (setIdx: number) => void;
  onPrevExercise: () => void;
  onNextExercise: () => void;
}

/**
 * Ledger aberto de séries inspirado em GymPR, Strong e MacroFactor Workouts:
 * - Zero caixas aninhadas ou bolhas verdes pesadas por linha.
 * - A série ativa ganha uma faixa lateral laranja e expande um painel integrado
 *   de ajuste rápido (carga, reps, RIR com leitura humana) + CTA único "Concluir série".
 * - Séries concluídas ficam limpas, escaneáveis e leves na vista.
 */
export function WorkoutSetTable({
  exerciseId,
  sets,
  bestRm1,
  showRir,
  onToggleRir,
  isMobile,
  canPrev,
  canNext,
  nextExerciseName,
  onUpdateSet,
  onToggleDone,
  onStartRest,
  onCycleKind,
  onAddSet,
  onRemoveSet,
  onPrevExercise,
  onNextExercise,
}: WorkoutSetTableProps) {
  const firstPendingIdx = sets.findIndex((s) => !s.done);
  const [focusedIdx, setFocusedIdx] = useState<number>(
    firstPendingIdx >= 0 ? firstPendingIdx : Math.max(0, sets.length - 1),
  );

  useEffect(() => {
    const nextPending = sets.findIndex((s) => !s.done);
    setFocusedIdx(nextPending >= 0 ? nextPending : Math.max(0, sets.length - 1));
  }, [exerciseId, sets.length, firstPendingIdx]);

  const [removing, setRemoving] = useState(false);
  /** Aviso de valor fora do intervalo, exibido sob a série editada */
  const [notice, setNotice] = useState<{ setIdx: number; field: "kg" | "reps"; text: string } | null>(null);
  const noticeId = useId();
  useEffect(() => {
    setRemoving(false);
    setNotice(null);
  }, [exerciseId, sets.length]);

  const updateSet = (si: number, patch: Partial<LiveSet>) => {
    setNotice(null);
    onUpdateSet(si, patch);
  };
  const toggleDone = (si: number) => {
    setNotice(null);
    onToggleDone(si);
  };
  const describedBy = (si: number, field: "kg" | "reps") =>
    notice?.setIdx === si && notice.field === field ? noticeId : undefined;

  const doneCount = sets.filter((s) => s.done).length;
  const bestDoneRm = sets.reduce((best, s) => {
    if (!s.done || s.kind === "W") return best;
    return Math.max(best, calc1RM(Number(s.kg) || 0, Number(s.reps) || 0));
  }, 0);
  const beatPr = bestDoneRm > bestRm1;

  const gridCols = showRir
    ? "grid-cols-[2rem_3.75rem_minmax(0,1fr)_minmax(0,0.8fr)_2.25rem_2.25rem]"
    : "grid-cols-[2rem_4.25rem_minmax(0,1.1fr)_minmax(0,0.9fr)_2.25rem]";

  const applyPrevious = (si: number, prev: string) => {
    const previous = parsePrevious(prev);
    if (!previous) return;
    updateSet(si, previous);
    setFocusedIdx(si);
  };

  const footerBtn = cn(
    "inline-flex items-center rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    isMobile ? "h-10" : "h-7",
  );

  const cellInputCls =
    "h-9 rounded-md border-0 bg-transparent px-1 text-center text-sm font-semibold tabular-nums text-foreground transition-colors placeholder:text-muted-foreground [appearance:textfield] hover:bg-muted/50 focus:bg-card focus-visible:ring-offset-0 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-now [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

  return (
    <section aria-label="Registro de séries" className="flex flex-col">
      {/* Cabeçalho calmo e alinhado numa única altura */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground">Séries</h3>
          <span className="text-xs font-medium tabular-nums text-muted-foreground">
            {doneCount}/{sets.length}
          </span>
          <span className="text-muted-foreground/40" aria-hidden>
            ·
          </span>
          {beatPr ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums text-foreground">
              <Trophy className="size-3.5 text-primary" aria-hidden />
              1RM {fmt1(bestDoneRm)} kg
            </span>
          ) : (
            <span className="truncate text-xs tabular-nums text-muted-foreground">
              1RM {fmt1(bestRm1)} kg
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            onClick={onToggleRir}
            aria-pressed={showRir}
            title="Mostrar ou ocultar coluna de RIR (repetições na reserva)"
            variant={showRir ? "secondary" : "ghost"} size="sm" className="gap-1 rounded-full"
          >
            <span
              aria-hidden
              className={cn("size-1.5 rounded-full", showRir ? "bg-primary" : "bg-muted-foreground/40")}
            />
            RIR
          </Button>
          <HelpTip term="RIR e tipos de série">
            <p>
              <strong className="font-semibold">RIR</strong>: quantas repetições você ainda faria ao parar. 0 é falha, 2 é
              sobrar duas.
            </p>
            <p className="mt-2">
              <strong className="font-semibold">Tipo</strong>: W é aquecimento e não conta no volume; número é série de
              trabalho; F é até a falha. Toque no marcador para alternar.
            </p>
          </HelpTip>
        </div>
      </div>

      {/* Superfície única em ledger (cabeçalho + linhas separadas por fio sutil) */}
      <div className="overflow-hidden rounded-xl border border-border/75 bg-card">
        {/* Cabeçalho das colunas */}
        <div
          className={cn(
            "grid items-center gap-1 border-b border-border/65 bg-muted/30 px-2.5 py-2 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground",
            gridCols,
          )}
        >
          <span>Set</span>
          <span>Anterior</span>
          <span>kg</span>
          <span>Reps</span>
          {showRir && <span>RIR</span>}
          <span className="flex justify-center">
            <span className="sr-only">{removing ? "Remover" : "Concluído"}</span>
            {removing ? <Trash2 className="size-3" aria-hidden /> : <Check className="size-3" aria-hidden />}
          </span>
        </div>

        {/* Linhas de séries */}
        <div className="divide-y divide-border/55">
          {sets.map((st, si) => {
            const workNum = sets.slice(0, si + 1).filter((x) => x.kind !== "W").length;
            const label = st.kind === "W" ? "W" : st.kind === "F" ? "F" : String(workNum);
            const isFocused = si === focusedIdx && !st.done;

            return (
              <div
                key={si}
                className={cn(
                  "relative transition-colors",
                  isFocused && "bg-muted/25",
                  st.done && "bg-card",
                )}
              >
                {/* Filete lateral laranja na série ativa (estilo GymPR) */}
                {isFocused && (
                  <span
                    aria-hidden
                    className="absolute inset-y-0 left-0 w-[3px] bg-primary"
                  />
                )}

                <div
                  onClick={() => !st.done && setFocusedIdx(si)}
                  className={cn(
                    "grid items-center gap-1 px-2.5 py-2",
                    gridCols,
                    !st.done && "cursor-pointer",
                  )}
                >
                  {/* Tipo da série (W / 1..N / F) tipográfico e leve */}
                  <ButtonSurface
                    onClick={(e) => {
                      e.stopPropagation();
                      onCycleKind(si);
                    }}
                    aria-label={`Série ${si + 1}, ${KIND_LABEL[st.kind]}. Alternar tipo`}
                    title="Toque para alternar: W (Aquecimento) / Trabalho / F (Falha)"
                    className="relative mx-auto flex size-8 items-center after:absolute after:-inset-x-0.5 after:-inset-y-2 justify-center rounded-md transition-colors hover:bg-muted"
                  >
                    <span
                      className={cn(
                        "inline-flex size-6 items-center justify-center rounded-md text-xs font-bold tabular-nums",
                        st.kind === "W"
                          ? "bg-now/15 text-now"
                          : st.kind === "F"
                            ? "bg-primary/15 text-primary"
                            : st.done
                              ? "text-muted-foreground"
                              : "text-foreground",
                      )}
                    >
                      {label}
                    </span>
                  </ButtonSurface>

                  {/* Anterior clicável (1 toque copia carga × reps) */}
                  <ButtonSurface
                    onClick={(e) => {
                      e.stopPropagation();
                      applyPrevious(si, st.prev);
                    }}
                    title="Toque para copiar carga e reps anteriores"
                    aria-label={`Copiar série anterior: ${st.prev}${st.done && st.pr ? " (PR nesta série)" : ""}`}
                    className="flex min-h-9 flex-col items-center justify-center rounded-md text-center transition-colors hover:bg-muted/60 [&_svg]:size-2.5"
                  >
                    <span className="text-xs tabular-nums text-muted-foreground">{st.prev}</span>
                    {st.done && st.pr && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold leading-tight text-primary">
                        <Trophy className="size-2.5" aria-hidden />
                        PR
                      </span>
                    )}
                  </ButtonSurface>

                  {/* Carga (kg) limpa sem caixote */}
                  <SetNumberInput
                    step="2.5"
                    min={0}
                    max={KG_MAX}
                    value={st.kg}
                    onFocus={() => setFocusedIdx(si)}
                    onCommit={(kg) => updateSet(si, { kg })}
                    onReject={(kept) =>
                      setNotice({ setIdx: si, field: "kg", text: `Carga vai de 0 a ${KG_MAX} kg. Mantido: ${fmt1(kept)} kg.` })
                    }
                    aria-describedby={describedBy(si, "kg")}
                    aria-label={`Carga da série ${si + 1} em kg`}
                    className={cn(
                      cellInputCls,
                      st.done ? "text-foreground/75" : isFocused ? "text-base font-bold text-foreground" : "text-foreground",
                    )}
                  />

                  {/* Repetições */}
                  <SetNumberInput
                    step="1"
                    min={1}
                    max={REPS_MAX}
                    integer
                    value={st.reps}
                    onFocus={() => setFocusedIdx(si)}
                    onCommit={(reps) => updateSet(si, { reps })}
                    onReject={(kept) =>
                      setNotice({ setIdx: si, field: "reps", text: `Use de 1 a ${REPS_MAX} reps inteiras. Mantido: ${kept}.` })
                    }
                    aria-describedby={describedBy(si, "reps")}
                    aria-label={`Repetições da série ${si + 1}`}
                    className={cn(
                      cellInputCls,
                      st.done ? "text-foreground/75" : isFocused ? "text-base font-bold text-foreground" : "text-foreground",
                    )}
                  />

                  {/* RIR */}
                  {showRir && (
                    <Select value={st.rir || "none"} onValueChange={(v) => updateSet(si, { rir: v === "none" ? "" : v })}>
                      <SelectTrigger
                        onFocus={() => setFocusedIdx(si)}
                        aria-label={`RIR da série ${si + 1}`}
                        className={cn(
                          "h-9 justify-center rounded-md border-0 bg-transparent px-0 font-semibold tabular-nums hover:bg-muted/50 focus:ring-offset-0 [&>svg]:hidden",
                          st.done ? "text-muted-foreground" : "text-foreground",
                        )}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent align="end" className="min-w-20">
                        <SelectItem value="none">—</SelectItem>
                        {RIR_OPTIONS.map((r) => (
                          <SelectItem key={r} value={r}>
                            {r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}

                  {/* Check / Remover — discreto e tátil */}
                  <div className="flex justify-center">
                    {removing ? (
                      <Button
                        type="button"
                        disabled={sets.length <= 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveSet(si);
                          setRemoving(false);
                        }}
                        aria-label={`Remover série ${si + 1}`}
                        variant="secondary" size="icon" className="rounded-full hover:text-destructive"
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    ) : (
                      <MotionButton
                        type="button"
                        variant="ghost"
                        size="icon"
                        whileTap={{ scale: 0.88 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleDone(si);
                        }}
                        aria-pressed={st.done}
                        aria-label={`Marcar série ${si + 1}`}
                        className={cn(
                          "relative flex size-8 items-center justify-center rounded-full transition-colors after:absolute after:-inset-x-0.5 after:-inset-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          st.done
                            ? "bg-positive text-background"
                            : isFocused
                              ? "border border-primary/45 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground"
                              : "border border-border bg-transparent text-muted-foreground/70 hover:border-positive hover:text-positive",
                        )}
                      >
                        <motion.span
                          key={st.done ? "done" : "todo"}
                          initial={st.done ? { scale: 0.65, opacity: 0 } : false}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: "spring", stiffness: 460, damping: 32 }}
                        >
                          <Check className="size-4 stroke-[2.5]" aria-hidden />
                        </motion.span>
                      </MotionButton>
                    )}
                  </div>
                </div>

                {notice?.setIdx === si && (
                  <p id={noticeId} role="status" className="px-3 pb-2 text-xs tabular-nums text-foreground">
                    {notice.text}
                  </p>
                )}

                {/* Painel integrado da série ativa (inspirado no GymPR: ajuste rápido + leitura de RIR + 1 CTA forte) */}
                <AnimatePresence initial={false}>
                  {isFocused && !removing && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="flex flex-col gap-2.5 border-t border-border/50 bg-muted/20 px-3 pb-3 pt-2.5">
                        {/* Controles táteis de carga + repetições lado a lado */}
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex items-center justify-between rounded-lg bg-card ring-1 ring-border/70">
                            <Button
                              type="button"
                              onClick={() => updateSet(si, { kg: Math.max(0, +(st.kg - 2.5).toFixed(1)) })}
                              aria-label="Reduzir 2,5 kg"
                              variant="ghost" size="icon" className="size-11"
                            >
                              <Minus aria-hidden />
                            </Button>
                            <div className="select-none text-center leading-tight">
                              <div className="text-xs font-semibold tabular-nums text-foreground">
                                {fmt1(st.kg)} kg
                              </div>
                              <div className="text-[10px] text-muted-foreground">±2,5 kg</div>
                            </div>
                            <Button
                              type="button"
                              onClick={() => updateSet(si, { kg: Math.min(KG_MAX, +(st.kg + 2.5).toFixed(1)) })}
                              aria-label="Aumentar 2,5 kg"
                              variant="ghost" size="icon" className="size-11"
                            >
                              <Plus aria-hidden />
                            </Button>
                          </div>

                          <div className="flex items-center justify-between rounded-lg bg-card ring-1 ring-border/70">
                            <Button
                              type="button"
                              onClick={() => updateSet(si, { reps: Math.max(1, st.reps - 1) })}
                              aria-label="Reduzir 1 repetição"
                              variant="ghost" size="icon" className="size-11"
                            >
                              <Minus aria-hidden />
                            </Button>
                            <div className="select-none text-center leading-tight">
                              <div className="text-xs font-semibold tabular-nums text-foreground">
                                {st.reps} reps
                              </div>
                              <div className="text-[10px] text-muted-foreground">±1 rep</div>
                            </div>
                            <Button
                              type="button"
                              onClick={() => updateSet(si, { reps: Math.min(REPS_MAX, st.reps + 1) })}
                              aria-label="Aumentar 1 repetição"
                              variant="ghost" size="icon" className="size-11"
                            >
                              <Plus aria-hidden />
                            </Button>
                          </div>
                        </div>

                        {/* Seletor tátil de RIR + tradução humana (inspiração GymPR) */}
                        {showRir && (
                          <div className={cn("flex items-center justify-between gap-2", isMobile && "flex-wrap gap-y-1.5")}>
                            <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
                              {st.rir && RIR_CUE[st.rir] ? RIR_CUE[st.rir] : "Quantas sobraram?"}
                            </span>
                            <span aria-hidden className="shrink-0 select-none text-[11px] font-semibold text-foreground">
                              RIR
                            </span>
                            <div
                              role="group"
                              aria-label="Selecionar RIR da série ativa"
                              className={cn("flex shrink-0 items-center gap-0.5 rounded-lg bg-muted/70 p-0.5", isMobile && "w-full")}
                            >
                              {(["0", "1", "2", "3"] as const).map((val) => {
                                const isTop = val === "3";
                                // A tabela aceita 4 e 5; aqui os dois caem em "3+"
                                const active = isTop ? Number(st.rir) >= 3 : st.rir === val;
                                return (
                                  <Button
                                    key={val}
                                    type="button"
                                    aria-pressed={active}
                                    aria-label={isTop ? "RIR 3 ou mais" : `RIR ${val}`}
                                    onClick={() => updateSet(si, { rir: active ? "" : val })}
                                    variant="ghost" size="sm" className={cn("font-semibold tabular-nums hover:no-underline max-md:min-w-0", isMobile ? "h-9 flex-1" : "h-6 w-7", active ? "bg-card shadow-sm" : "text-muted-foreground")}
                                  >
                                    {isTop ? "3+" : val}
                                  </Button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* CTA único de conclusão da série ativa */}
                        <Button
                          type="button"
                          onClick={() => toggleDone(si)}
                          variant="default" className="h-11 w-full font-semibold"
                        >
                          <Check className="stroke-[2.5]" aria-hidden />
                          Concluir série {label}
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* Rodapé discreto do ledger: + Série e Remover sem peso visual */}
        <div className="flex items-center justify-between border-t border-border/60 bg-muted/15 px-3 py-1.5">
          <Button
            type="button"
            onClick={onAddSet}
            variant="ghost" size="sm" className={cn(isMobile && "h-10", "px-1.5 text-primary hover:text-primary")}
          >
            <Plus aria-hidden />
            Adicionar série
          </Button>
          {onStartRest && (
            <Button
              type="button"
              onClick={onStartRest}
              variant="ghost" size="sm" className={cn(isMobile && "h-10", "ml-auto px-2 text-muted-foreground")}
            >
              <Timer aria-hidden />
              Descanso
            </Button>
          )}
          {sets.length > 1 && (
            <Button
              type="button"
              onClick={() => setRemoving((v) => !v)}
              aria-pressed={removing}
              variant={removing ? "secondary" : "ghost"} size="sm" className={cn(isMobile && "h-10", "px-2", !removing && "text-muted-foreground")}
            >
              {removing ? "Cancelar" : "Remover"}
            </Button>
          )}
        </div>
      </div>

      {/* Navegação leve entre exercícios */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <Button
          type="button"
          disabled={!canPrev}
          onClick={onPrevExercise}
          variant="ghost" size="sm" className="h-11 text-muted-foreground"
        >
          <ChevronLeft aria-hidden />
          Anterior
        </Button>
        <Button
          type="button"
          disabled={!canNext}
          onClick={onNextExercise}
          variant={doneCount === sets.length && canNext ? "default" : "secondary"} size="sm" className="h-11 min-w-0 px-3"
        >
          <span className="truncate">
            {nextExerciseName ? `Próximo: ${shortExerciseName(nextExerciseName)}` : "Próximo"}
          </span>
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </section>
  );
}
