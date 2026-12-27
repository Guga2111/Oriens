import { useState } from "react";
import { Activity, ArrowRightLeft, ChevronDown, Pencil, Play, Plus, Trophy } from "lucide-react";
import { HeaderActions } from "@/components/common/HeaderActions";
import { HeaderSearch } from "@/components/common/HeaderSearch";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ExercisePhoto } from "../components/ExercisePhoto";
import { ButtonSurface } from "../components/ButtonSurface";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { CustomExerciseDialog, type CustomExerciseSeed } from "../components/CustomExerciseDialog";
import { ExerciseLibrary } from "../components/ExerciseLibrary";
import { LiveWorkoutMorph } from "../components/LiveWorkoutMorph";
import {
  RoutineEditorDialog,
  type SlotExerciseConfig,
} from "../components/RoutineEditorDialog";
import {
  fmtInt,
  INITIAL_MUSCLES,
  ROUTINES,
  SLOT_EXERCISE_IDS,
  PULSE_7D,
  WEEK_DAYS,
  SESSIONS_HISTORY,
  type ExerciseItem,
  type MuscleId,
  type Routine,
} from "../data/healthFixtures";

const today = PULSE_7D.find((day) => day.today)!.dow;

function defaultSlot(routine: Routine) {
  const { slots } = routine;
  if (routine.mode === "FIXED_DAYS") {
    const start = WEEK_DAYS.indexOf(today);
    for (let offset = 0; offset < WEEK_DAYS.length; offset++) {
      const day = WEEK_DAYS[(start + offset) % WEEK_DAYS.length];
      const scheduled = slots.find((slot) => slot.days?.includes(day));
      if (scheduled) return scheduled;
    }
  }
  return slots.find((slot) => slot.next) ?? slots[0];
}

interface TreinosViewProps {
  isMobile: boolean;
  showSlices: boolean;
  exercises: ExerciseItem[];
  onAddExercise: (ex: ExerciseItem) => void;
  onStartLive: (sessionLabel?: string, plan?: SlotExerciseConfig[]) => void;
  activeSession: string | null;
  liveElapsedSec: number;
  onOpenDemo: (ex: ExerciseItem) => void;
  cardioLogs: { id: string; date: string; kind: string; dur: string; dist: string }[];
  onLogCardio: () => void;
}

export function TreinosView({
  isMobile,
  showSlices,
  exercises,
  onAddExercise,
  onStartLive,
  activeSession,
  liveElapsedSec,
  onOpenDemo,
  cardioLogs,
  onLogCardio,
}: TreinosViewProps) {
  const [subview, setSubview] = useState<"fichas" | "biblioteca">("fichas");
  const [routines, setRoutines] = useState<Routine[]>(ROUTINES);
  const [slotExercises, setSlotExercises] = useState<Record<string, SlotExerciseConfig[]>>(SLOT_EXERCISE_IDS);
  const [activeRoutineId, setActiveRoutineId] = useState<string>(ROUTINES[0].id);
  const [selectedSlotId, setSelectedSlotId] = useState<string>("pull-b");
  const [otherRoutinesOpen, setOtherRoutinesOpen] = useState<boolean>(false);
  const [routineEditorOpen, setRoutineEditorOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<Routine | null>(null);

  const [search, setSearch] = useState({ open: false, query: "" });
  const [customOpen, setCustomOpen] = useState(false);
  const [customSeed, setCustomSeed] = useState<CustomExerciseSeed>({ name: "", muscle: "BACK" });

  const activeRoutine = routines.find((r) => r.id === activeRoutineId) ?? routines[0];
  const otherRoutines = routines.filter((r) => r.id !== activeRoutine.id);
  const activeSlot =
    activeRoutine.slots.find((s) => s.id === selectedSlotId) ??
    defaultSlot(activeRoutine);

  const previewExercises = (slotExercises[activeSlot.id] ?? [])
    .map((item) => ({
      ...item,
      ex: exercises.find((e) => e.id === item.id),
    }))
    .filter((item): item is { id: string; sets: string; ex: ExerciseItem } => Boolean(item.ex));

  const openCustom = (name = "", muscle?: MuscleId) => {
    setCustomSeed({ name, muscle: muscle ?? "BACK" });
    setCustomOpen(true);
  };

  const handleSelectRoutine = (routineId: string) => {
    const rt = routines.find((r) => r.id === routineId);
    if (!rt) return;
    setActiveRoutineId(rt.id);
    setSelectedSlotId(defaultSlot(rt).id);
    setOtherRoutinesOpen(false);
  };

  const openNewRoutine = () => {
    setEditingRoutine(null);
    setRoutineEditorOpen(true);
  };

  const openEditRoutine = (rt: Routine) => {
    setEditingRoutine(rt);
    setRoutineEditorOpen(true);
  };

  const handleSaveRoutine = (nextRoutine: Routine, nextSlotMap: Record<string, SlotExerciseConfig[]>) => {
    setRoutines((prev) => {
      const exists = prev.some((r) => r.id === nextRoutine.id);
      return exists
        ? prev.map((r) => (r.id === nextRoutine.id ? nextRoutine : r))
        : [nextRoutine, ...prev];
    });
    setSlotExercises((prev) => ({ ...prev, ...nextSlotMap }));
    setActiveRoutineId(nextRoutine.id);
    setSelectedSlotId(defaultSlot(nextRoutine).id);
    setOtherRoutinesOpen(false);
  };

  const slotShortLabel = (title: string) => title.split(" — ")[0];

  return (
    <>
      <h1 className="sr-only">Treinos</h1>
      <HeaderActions>
        {subview === "biblioteca" && (
          <HeaderSearch
            label="Buscar exercício"
            inputLabel="Buscar exercício"
            placeholder="Buscar exercício"
            value={search.query}
            onChange={(query) => setSearch((prev) => ({ ...prev, query }))}
            open={search.open}
            onOpenChange={(open) => setSearch((prev) => ({ ...prev, open }))}
          />
        )}
        {/* No celular, a busca aberta ocupa o lugar das outras ações */}
        {!(isMobile && subview === "biblioteca" && search.open) && (
          <>
            <SegmentedControl<"fichas" | "biblioteca">
              label="Visão de treinos"
              value={subview}
              onChange={setSubview}
              className={cn(isMobile && "[&>button]:max-md:min-h-0 [&>button]:max-md:min-w-0 [&>button]:max-md:px-2")}
              options={[
                { value: "fichas", label: isMobile ? "Fichas" : "Fichas & Histórico" },
                { value: "biblioteca", label: isMobile ? `Bib. (${exercises.length})` : `Biblioteca (${exercises.length})` },
              ]}
            />
            {subview === "fichas" && (
              <Button
                size="sm"
                variant="outline"
                onClick={openNewRoutine}
                aria-label="Nova ficha"
                className={cn(isMobile && "size-7 px-0 max-md:min-h-0 max-md:min-w-0")}
              >
                <Plus aria-hidden />
                {!isMobile && <span>Nova ficha</span>}
              </Button>
            )}
            <LiveWorkoutMorph
              label={isMobile ? "Ao vivo" : "Treino ao vivo"}
              align="right"
              compact={isMobile}
              activeSession={activeSession}
              elapsedSec={liveElapsedSec}
              onStartSession={onStartLive}
            />
          </>
        )}
      </HeaderActions>

      {subview === "fichas" ? (
        isMobile ? (
          /* VISÃO MOBILE DEDICADA (390px) — inspirada em Fitbod / openGym / Hevy / shadcn.io Media Reel:
             1. Hero visual do próximo treino com carrossel de fotos reais dos exercícios + 1 CTA claro
             2. Pílulas da rotação ativa (1 toque troca a prévia visual dos exercícios)
             3. Outras fichas recolhidas num Collapsible limpo (fim da parede de 14 badges e 4 botões Iniciar)
             4. Histórico recente compacto */
          <div className="flex flex-col gap-7">
            {/* 1. Hero visual do treino selecionado */}
            <section data-tour="treinos" aria-label="Treino selecionado" className="flex flex-col gap-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground">{activeRoutine.name}</span>
                    {(activeSlot.next || activeSlot.days?.includes(today)) && (
                      <Badge variant="outline" className="h-5 border-primary/45 px-1.5 text-[11px] text-primary">
                        Hoje
                      </Badge>
                    )}
                  </div>
                  <h2 className="mt-1 text-lg font-semibold leading-snug tracking-tight text-foreground">
                    {activeSlot.title}
                  </h2>
                  <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                    {activeSlot.exercises} exercícios · {activeRoutine.duration} · última vez: {activeSlot.last.toLowerCase()}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openEditRoutine(activeRoutine)}
                  aria-label="Editar ficha ativa"
                  className="h-10 shrink-0 px-3 text-xs text-muted-foreground"
                >
                  <Pencil className="size-3.5" aria-hidden />
                  Editar
                </Button>
              </div>

              {/* Carrossel horizontal de demonstrações reais (shadcn.io Media Reel) */}
              <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-1" role="list" aria-label="Exercícios desta sessão">
                {previewExercises.map(({ id, sets, ex }) => (
                  <ButtonSurface
                    key={id}
                    role="listitem"
                    onClick={() => onOpenDemo(ex)}
                    className="group flex w-44 shrink-0 snap-start flex-col gap-1.5 text-left [&_svg]:size-3.5"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-muted">
                      <ExercisePhoto src={ex.frames[0]} className="size-full transition-transform duration-200 group-hover:scale-[1.03]" />
                      <span className="absolute bottom-2 right-2 inline-flex size-7 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-sm">
                        <Play className="size-3.5 fill-current" />
                      </span>
                      <span className="absolute left-2 top-2 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-white backdrop-blur-sm">
                        {sets}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-foreground">{ex.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {INITIAL_MUSCLES[ex.primary].name} · {ex.equip}
                      </div>
                    </div>
                  </ButtonSurface>
                ))}
              </div>

              {/* Único CTA principal de largura total na primeira dobra */}
              <Button className="h-11 w-full" onClick={() => onStartLive(activeSlot.title, slotExercises[activeSlot.id])}>
                <Play aria-hidden />
                Iniciar {slotShortLabel(activeSlot.title)}
              </Button>
            </section>

            {/* 2. Pílulas interativas da rotação da ficha ativa */}
            <section aria-label="Dias da ficha ativa" className="flex flex-col gap-2.5">
              <div>
                <h2 className="text-sm font-semibold text-foreground">{activeRoutine.mode === "FIXED_DAYS" ? "Agenda da ficha" : "Rotação da ficha"}</h2>
                <span className="text-xs text-muted-foreground">{activeRoutine.modeLabel}</span>
              </div>

              <ToggleGroup
                type="single"
                value={activeSlot.id}
                onValueChange={(id) => id && setSelectedSlotId(id)}
                aria-label="Sessões da ficha"
                className="justify-start gap-1.5 overflow-x-auto p-0.5"
              >
                {activeRoutine.slots.map((sl) => {
                  return (
                    <ToggleGroupItem
                      key={sl.id}
                      value={sl.id}
                      className="h-10 shrink-0 gap-1.5 bg-muted/60 px-3.5 text-xs text-foreground hover:text-foreground data-[state=on]:bg-foreground data-[state=on]:text-background data-[state=on]:hover:bg-foreground/90 data-[state=on]:hover:text-background"
                    >
                      <span className="text-left">
                        {slotShortLabel(sl.title)}
                        {sl.days && <span className="block font-normal">{sl.days.join(" · ")}</span>}
                      </span>
                      {(sl.next || sl.days?.includes(today)) && (
                        <span className="size-1.5 rounded-full bg-primary" role="img" aria-label="Próximo treino" />
                      )}
                    </ToggleGroupItem>
                  );
                })}
              </ToggleGroup>

              {/* Collapsible discreto para trocar entre outras fichas / modelos */}
              <div className="pt-1">
                <ButtonSurface
                  aria-expanded={otherRoutinesOpen}
                  onClick={() => setOtherRoutinesOpen((v) => !v)}
                  className="flex min-h-11 w-full items-center justify-between rounded-lg bg-muted/40 px-3 py-2.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted/70 [&_svg]:size-4"
                >
                  <span>Trocar ficha ou modelo ({otherRoutines.length} disponíveis)</span>
                  <ChevronDown
                    className={cn("size-4 text-muted-foreground transition-transform", otherRoutinesOpen && "rotate-180")}
                    aria-hidden
                  />
                </ButtonSurface>

                {otherRoutinesOpen && (
                  <TooltipProvider>
                    <ul className="mt-2 divide-y divide-border/60">
                      {otherRoutines.map((rt) => (
                        <li key={rt.id} className="flex items-center justify-between gap-3 py-2.5">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-foreground">{rt.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {rt.modeLabel} · {rt.slots.length} {rt.slots.length === 1 ? "sessão" : "sessões"} · {rt.duration}
                            </div>
                          </div>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-10 shrink-0"
                                aria-label={`Usar esta ficha, ${rt.name}`}
                                onClick={() => handleSelectRoutine(rt.id)}
                              >
                                <ArrowRightLeft aria-hidden />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent side="top" align="end">Usar esta ficha</TooltipContent>
                          </Tooltip>
                        </li>
                      ))}
                    </ul>
                  </TooltipProvider>
                )}
              </div>
            </section>

            {/* 3. Cardio simples (Fatia 2) */}
            {showSlices && (
              <section aria-label="Cardio simples" className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Activity className="size-4 text-primary" />
                    Cardio simples
                    <Badge variant="outline" className="border-dashed border-primary/60 text-xs font-medium text-primary">
                      Fatia 2
                    </Badge>
                  </h2>
                  <Button size="sm" variant="ghost" onClick={onLogCardio}>
                    <Plus />
                    Registrar
                  </Button>
                </div>
                <ul className="divide-y divide-border/50">
                  {cardioLogs.map((c) => (
                    <li key={c.id} className="flex items-center justify-between py-2 text-xs">
                      <span>
                        <strong className="font-medium text-foreground">{c.kind}</strong>{" "}
                        <span className="text-muted-foreground">· {c.date}</span>
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {c.dur} · {c.dist}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* 4. Histórico recente compacto */}
            <section aria-label="Histórico recente" className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-foreground">Histórico recente</h2>
                <span className="text-xs text-muted-foreground">Últimas sessões</span>
              </div>
              <ul className="divide-y divide-border/60">
                {SESSIONS_HISTORY.map((sh) => (
                  <li key={sh.id} className="flex flex-col gap-1 py-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <strong className="truncate text-sm font-medium text-foreground">
                        {slotShortLabel(sh.name)}
                      </strong>
                      <span className="shrink-0 text-xs text-muted-foreground">{sh.date}</span>
                    </div>
                    <div className="text-xs tabular-nums text-muted-foreground">
                      {sh.dur} · {fmtInt(sh.vol)} kg · {sh.sets} séries
                    </div>
                    {sh.prNote && (
                      <div className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                        <Trophy className="size-3.5 shrink-0" />
                        <span className="truncate">PR · {sh.prNote}</span>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        ) : (
          /* VISÃO DESKTOP (1440px) — 2 colunas limpas com ficha ativa interativa + demonstrações sincronizadas */
          <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] items-start gap-8">
            <div className="flex flex-col gap-5">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-foreground">Ficha ativa{activeRoutine.mode === "SEQUENTIAL" && " e rotação"}</h2>
                <span className="text-xs text-muted-foreground">{activeRoutine.modeLabel}</span>
              </div>

              <section data-tour="treinos" className="flex flex-col gap-3 rounded-lg border border-primary/40 bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm font-semibold text-foreground">{activeRoutine.name}</strong>
                      <Badge variant="outline" className="border-primary/45 text-primary">
                        {activeRoutine.modeLabel}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Selecionado: <strong className="font-medium text-foreground">{activeSlot.title}</strong> ·{" "}
                      {activeRoutine.duration}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => openEditRoutine(activeRoutine)}>
                      <Pencil aria-hidden />
                      Editar
                    </Button>
                    <Button size="sm" onClick={() => onStartLive(activeSlot.title, slotExercises[activeSlot.id])}>
                      <Play />
                      Iniciar {slotShortLabel(activeSlot.title)}
                    </Button>
                  </div>
                </div>

                <ul className="divide-y divide-border/50">
                  {activeRoutine.slots.map((sl) => {
                    const isSel = sl.id === activeSlot.id;
                    return (
                      <li key={sl.id}>
                        <ButtonSurface
                          onClick={() => setSelectedSlotId(sl.id)}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-xs transition-colors",
                            isSel ? "bg-muted/70" : "hover:bg-muted/40",
                          )}
                        >
                          <span className="flex items-center gap-2 font-medium text-foreground">
                            <span>
                              {sl.title}
                              {sl.days && <span className="block font-normal text-muted-foreground">{sl.days.join(" · ")}</span>}
                            </span>
                            {(sl.next || sl.days?.includes(today)) && (
                              <Badge variant="outline" className="h-5 border-primary/45 text-[11px] text-primary">
                                Hoje
                              </Badge>
                            )}
                          </span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">
                            {sl.exercises} exerc. · {sl.last}
                          </span>
                        </ButtonSurface>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* Outras fichas em formato compacto */}
              <div className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-sm font-semibold text-foreground">Outras fichas e modelos</h2>
                  <span className="text-xs text-muted-foreground">Clique para ativar</span>
                </div>
                <ul className="divide-y divide-border/60">
                  {otherRoutines.map((rt) => (
                    <li key={rt.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <strong className="text-sm font-medium text-foreground">{rt.name}</strong>
                          <Badge variant="secondary">{rt.modeLabel}</Badge>
                        </div>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {rt.slots.length} {rt.slots.length === 1 ? "sessão" : "sessões"} · {rt.duration}
                          {rt.mode === "FIXED_DAYS" && ` · ${WEEK_DAYS.filter((day) => rt.slots.some((slot) => slot.days?.includes(day))).join(", ")}`}
                        </div>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => handleSelectRoutine(rt.id)}>
                        Ativar
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>

              {showSlices && (
                <section aria-label="Cardio simples" className="flex flex-col gap-3 pt-2">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Activity className="size-4 text-primary" />
                      Cardio simples
                      <Badge variant="outline" className="border-dashed border-primary/60 text-xs font-medium text-primary">
                        Fatia 2
                      </Badge>
                    </h2>
                    <Button size="sm" variant="outline" onClick={onLogCardio}>
                      <Plus />
                      Registrar cardio
                    </Button>
                  </div>
                  <ul className="divide-y divide-border/50">
                    {cardioLogs.map((c) => (
                      <li key={c.id} className="flex items-center justify-between py-2 text-xs">
                        <span>
                          <strong className="font-medium text-foreground">{c.kind}</strong>{" "}
                          <span className="text-muted-foreground">· {c.date}</span>
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {c.dur} · {c.dist}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            <div className="flex flex-col gap-7">
              <section aria-label="Demonstrações da sessão selecionada" className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-foreground">
                    Demonstrações · {slotShortLabel(activeSlot.title)}
                  </h2>
                  <Button size="sm" variant="ghost" onClick={() => setSubview("biblioteca")}>
                    Ver todos
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {previewExercises.map(({ id, sets, ex }) => (
                    <ButtonSurface
                      key={id}
                      onClick={() => onOpenDemo(ex)}
                      className="group flex flex-col gap-1.5 text-left [&_svg]:size-3"
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-muted">
                        <ExercisePhoto src={ex.frames[0]} className="size-full transition-transform duration-200 group-hover:scale-[1.03]" />
                        <span className="absolute bottom-1.5 right-1.5 inline-flex size-6 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-sm">
                          <Play className="size-3 fill-current" />
                        </span>
                        <span className="absolute left-1.5 top-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-white backdrop-blur-sm">
                          {sets}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-foreground">{ex.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {INITIAL_MUSCLES[ex.primary].name} · {ex.equip}
                        </div>
                      </div>
                    </ButtonSurface>
                  ))}
                </div>
              </section>

              <section aria-label="Histórico recente" className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-sm font-semibold text-foreground">Histórico recente</h2>
                  <span className="text-xs text-muted-foreground">Últimas sessões</span>
                </div>
                <ul className="divide-y divide-border/60">
                  {SESSIONS_HISTORY.map((sh) => (
                    <li key={sh.id} className="flex flex-col gap-1.5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-sm font-medium text-foreground">{sh.name}</strong>
                        <span className="shrink-0 text-xs text-muted-foreground">{sh.date}</span>
                      </div>
                      <div className="text-xs tabular-nums text-muted-foreground">
                        {sh.dur} · {fmtInt(sh.vol)} kg volume · {sh.sets} séries efetivas
                      </div>
                      {sh.prNote && (
                        <Badge variant="outline" className="w-fit border-primary/45 text-primary">
                          <Trophy className="size-3" />
                          Novo PR · {sh.prNote}
                        </Badge>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        )
      ) : (
        <section aria-label="Biblioteca de exercícios">
          <ExerciseLibrary
            exercises={exercises}
            isMobile={isMobile}
            query={search.query}
            onClearQuery={() => setSearch({ open: false, query: "" })}
            onOpen={onOpenDemo}
            onCreate={openCustom}
          />
        </section>
      )}

      <RoutineEditorDialog
        open={routineEditorOpen}
        onOpenChange={setRoutineEditorOpen}
        initialRoutine={editingRoutine}
        slotExerciseMap={slotExercises}
        exercises={exercises}
        onSave={handleSaveRoutine}
        onRequestCustomExercise={() => {
          setSubview("biblioteca");
          openCustom();
        }}
      />

      <CustomExerciseDialog open={customOpen} seed={customSeed} onOpenChange={setCustomOpen} onCreate={onAddExercise} />
    </>
  );
}
