import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Reorder } from "framer-motion";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { RoutineExerciseRow } from "./RoutineExerciseRow";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  ModalActions,
  useViewportModal,
} from "./ResponsiveModal";
import { Input } from "@/components/ui/input";
import { ExercisePhoto } from "./ExercisePhoto";
import { ButtonSurface } from "./ButtonSurface";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "./dialogFocus";
import { INITIAL_MUSCLES, WEEK_DAYS, type WeekDay, type ExerciseItem, type Routine } from "../data/healthFixtures";

export interface SlotExerciseConfig {
  id: string;
  sets: string;
}

interface DraftSlot {
  id: string;
  title: string;
  days: WeekDay[];
  items: SlotExerciseConfig[];
}

interface RoutineEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialRoutine: Routine | null;
  slotExerciseMap: Record<string, SlotExerciseConfig[]>;
  exercises: ExerciseItem[];
  onSave: (routine: Routine, nextSlotExercises: Record<string, SlotExerciseConfig[]>) => void;
  onRequestCustomExercise?: () => void;
}

export function RoutineEditorDialog({
  open,
  onOpenChange,
  initialRoutine,
  slotExerciseMap,
  exercises,
  onSave,
  onRequestCustomExercise,
}: RoutineEditorDialogProps) {
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"SEQUENTIAL" | "FIXED_DAYS">("SEQUENTIAL");
  const [missingDays, setMissingDays] = useState(false);
  const dayError = useRef<HTMLParagraphElement>(null);
  const [slots, setSlots] = useState<DraftSlot[]>([]);
  const [activeSlotIdx, setActiveSlotIdx] = useState(0);
  const divisionInput = useRef<HTMLInputElement>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    setMissingDays(false);
    if (initialRoutine) {
      setName(initialRoutine.name);
      setMode(initialRoutine.mode);
      setSlots(
        initialRoutine.slots.map((sl) => ({
          id: sl.id,
          title: sl.title,
          days: sl.days ?? [],
          items: [...(slotExerciseMap[sl.id] ?? [])],
        })),
      );
    } else {
      const stamp = Date.now();
      setName("");
      setMode("SEQUENTIAL");
      setSlots([
        {
          id: `slot-${stamp}-a`,
          title: "Treino A — Superiores",
          days: [],
          items: [
            { id: "supino-reto", sets: "4×8–10" },
            { id: "puxada", sets: "4×8–10" },
          ],
        },
        {
          id: `slot-${stamp}-b`,
          title: "Treino B — Inferiores",
          days: [],
          items: [
            { id: "agachamento", sets: "4×6–8" },
            { id: "stiff", sets: "3×10" },
          ],
        },
      ]);
    }
    setActiveSlotIdx(0);
    setEditingTitle(false);
    setPickerOpen(false);
    setPickerQuery("");
  }, [open, initialRoutine, slotExerciseMap]);

  const { isMobile } = useViewportModal();
  const activeSlot = slots[activeSlotIdx];

  useEffect(() => {
    if (editingTitle) divisionInput.current?.scrollIntoView({ block: "nearest" });
  }, [editingTitle, activeSlotIdx]);

  useEffect(() => {
    if (missingDays) dayError.current?.focus();
  }, [missingDays, activeSlotIdx]);

  const openDivision = (index: number) => {
    setActiveSlotIdx(index);
    setEditingTitle(false);
    setPickerOpen(false);
    setPickerQuery("");
  };

  const addDivision = () => {
    const letter =
      Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ").find(
        (candidate) => !slots.some((slot) => slot.title.split(" — ")[0] === `Treino ${candidate}`),
      ) ?? String(slots.length + 1);
    const next = { id: crypto.randomUUID(), title: `Treino ${letter}`, days: [], items: [] };
    setSlots([...slots, next]);
    openDivision(slots.length);
    setEditingTitle(true);
  };

  const removeDivision = () => {
    if (slots.length <= 1) return;
    setSlots(slots.filter((slot) => slot !== activeSlot));
    openDivision(Math.min(activeSlotIdx, slots.length - 2));
  };

  const updateDivision = (change: Partial<Pick<DraftSlot, "title" | "items" | "days">>) => {
    setSlots((prev) => prev.map((slot, i) => (i === activeSlotIdx ? { ...slot, ...change } : slot)));
  };

  const toggleExerciseInSlot = (id: string) => {
    const { items } = activeSlot;
    updateDivision({
      items: items.some((item) => item.id === id)
        ? items.filter((item) => item.id !== id)
        : [...items, { id, sets: "3×10" }],
    });
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const items = [...activeSlot.items];
    const target = index + direction;
    if (!items[target]) return;
    [items[index], items[target]] = [items[target], items[index]];
    updateDivision({ items });
  };

  const totalExercises = slots.reduce((sum, s) => sum + s.items.length, 0);
  const filteredCatalog = exercises.filter((ex) => {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      ex.name.toLowerCase().includes(q) ||
      ex.equip.toLowerCase().includes(q) ||
      INITIAL_MUSCLES[ex.primary].name.toLowerCase().includes(q)
    );
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const missingIndex = slots.findIndex((slot) => !slot.days.length);
    if (mode === "FIXED_DAYS" && missingIndex >= 0) {
      openDivision(missingIndex);
      setMissingDays(true);
      return;
    }
    const cleanName = name.trim() || "Minha Ficha";
    const id = initialRoutine?.id ?? `rt-${Date.now()}`;
    const estMinutes = Math.max(30, Math.round((totalExercises / Math.max(1, slots.length)) * 11));

    const nextRoutine: Routine = {
      id,
      name: cleanName,
      mode,
      modeLabel: mode === "SEQUENTIAL" ? "Rotação sequencial" : "Dias fixos",
      duration: `${estMinutes} min`,
      slots: slots.map((sl, idx) => ({
        id: sl.id,
        title: sl.title.trim() || `Treino ${idx + 1}`,
        last: initialRoutine?.slots.find((orig) => orig.id === sl.id)?.last ?? "Nunca iniciado",
        exercises: sl.items.length,
        days: mode === "FIXED_DAYS" ? sl.days : undefined,
        next: mode === "SEQUENTIAL" && idx === 0,
      })),
    };

    const nextMap: Record<string, SlotExerciseConfig[]> = {};
    slots.forEach((sl) => {
      nextMap[sl.id] = sl.items;
    });

    onSave(nextRoutine, nextMap);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={focusDialogTitle}
        className={cn(
          "flex max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-xl flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0 shadow-2xl focus:outline-none",
          isMobile ? "[&>button]:top-6" : "[&>button]:top-2.5",
        )}
      >
        <DialogHeader className="border-b border-border/60 py-4 pl-5 pr-14">
          <DialogTitle
            {...dialogTitleProps}
            className={cn("text-base font-semibold leading-5", dialogTitleFocusCls)}
          >
            {initialRoutine ? "Editar ficha de treino" : "Criar ficha de treino"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Defina a agenda e monte os exercícios de cada divisão.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-col">
          <div className="min-h-0 overflow-y-auto overscroll-contain px-5 py-5">
            <Label className="flex flex-col gap-2 text-sm font-medium">
              Nome da ficha
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Hipertrofia ABC"
                className={cn("font-normal", isMobile && "h-10")}
                required
              />
            </Label>
            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="text-sm font-medium">Agenda</span>
              <SegmentedControl<Routine["mode"]>
                label="Agenda da ficha"
                options={[
                  { value: "SEQUENTIAL", label: "Rotação" },
                  { value: "FIXED_DAYS", label: "Dias fixos" },
                ]}
                value={mode}
                onChange={(value) => {
                  setMissingDays(false);
                  setMode(value);
                }}
                className={
                  isMobile
                    ? "[&_button]:relative [&_button]:after:absolute [&_button]:after:inset-x-0 [&_button]:after:-inset-y-2"
                    : undefined
                }
              />
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-border pt-3">
              <h3 className="text-sm font-semibold">Divisões</h3>
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={addDivision}
                className={cn("gap-1 px-0", isMobile && "h-10")}
              >
                <Plus aria-hidden /> Nova divisão
              </Button>
            </div>

            <div className="divide-y divide-border">
              {slots.map((slot, index) => {
                const expanded = index === activeSlotIdx;
                const title = slot.title.trim() || `Treino ${index + 1}`;
                return (
                  <section key={slot.id} aria-label={title} className="py-1">
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        aria-expanded={expanded}
                        onClick={() => openDivision(expanded ? -1 : index)}
                        className="h-auto min-h-11 min-w-0 flex-1 justify-start whitespace-normal px-0 text-left"
                      >
                        <ChevronDown
                          aria-hidden
                          className={cn("text-muted-foreground", !expanded && "-rotate-90")}
                        />
                        <span className="min-w-0 flex-1 break-words">
                          {title}
                          {mode === "FIXED_DAYS" && !expanded && (
                            <span className="block text-xs font-normal text-muted-foreground">
                              {slot.days.join(" · ") || "Sem dias definidos"}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 text-xs font-normal tabular-nums text-muted-foreground">
                          {slot.items.length} {slot.items.length === 1 ? "exercício" : "exercícios"}
                        </span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Editar divisão ${title}`}
                        className={cn("-mr-2 shrink-0", isMobile && "size-10")}
                        onClick={() => {
                          openDivision(index);
                          setEditingTitle(!expanded || !editingTitle);
                        }}
                      >
                        <Pencil aria-hidden />
                      </Button>
                    </div>
                    {expanded && (
                      <div className="pb-2">
                        {editingTitle && (
                          <div className="flex items-center gap-2 py-2">
                            <Input
                              ref={divisionInput}
                              aria-label="Nome da divisão"
                              value={slot.title}
                              autoFocus={!isMobile}
                              className={cn("min-w-0", isMobile && "h-10")}
                              onChange={(e) => updateDivision({ title: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  setEditingTitle(false);
                                }
                              }}
                            />
                            {slots.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Remover divisão"
                                className={cn("shrink-0", isMobile && "size-10")}
                                onClick={removeDivision}
                              >
                                <Trash2 aria-hidden />
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="secondary"
                              size="icon"
                              aria-label="Confirmar nome"
                              className={cn("shrink-0", isMobile && "size-10")}
                              onClick={() => setEditingTitle(false)}
                            >
                              <Check aria-hidden />
                            </Button>
                          </div>
                        )}
                        {mode === "FIXED_DAYS" && (
                          <fieldset className="mb-2 min-w-0">
                            <legend className="sr-only">Dias de treino de {title}</legend>
                            <div className="grid grid-cols-7 gap-1 py-1">
                              {WEEK_DAYS.map((day) => {
                                const selected = slot.days.includes(day);
                                return (
                                  <Button
                                    key={day}
                                    type="button"
                                    size="sm"
                                    variant={selected ? "default" : "secondary"}
                                    aria-pressed={selected}
                                    className={cn("px-0", isMobile && "h-10")}
                                    onClick={() => {
                                      setMissingDays(false);
                                      updateDivision({
                                        days: WEEK_DAYS.filter((d) =>
                                          d === day ? !selected : slot.days.includes(d),
                                        ),
                                      });
                                    }}
                                  >
                                    {day}
                                  </Button>
                                );
                              })}
                            </div>
                            {missingDays && !slot.days.length && (
                              <p role="alert" tabIndex={-1} ref={dayError} className="text-xs text-now">
                                Escolha pelo menos um dia para esta divisão.
                              </p>
                            )}
                          </fieldset>
                        )}
                        {!pickerOpen ? (
                          <>
                            <Reorder.Group
                              axis="y"
                              values={slot.items}
                              onReorder={(items) => updateDivision({ items })}
                              aria-label={`Exercícios de ${title}`}
                              className="divide-y divide-border/60"
                            >
                              {slot.items.map((item, i) => {
                                const exercise = exercises.find((ex) => ex.id === item.id);
                                if (!exercise) return null;
                                return (
                                  <RoutineExerciseRow
                                    key={item.id}
                                    exercise={exercise}
                                    item={item}
                                    index={i}
                                    count={slot.items.length}
                                    onSets={(sets) =>
                                      updateDivision({
                                        items: slot.items.map((entry) =>
                                          entry === item ? { ...entry, sets } : entry,
                                        ),
                                      })
                                    }
                                    onMove={(direction) => moveItem(i, direction)}
                                    onRemove={() => toggleExerciseInSlot(item.id)}
                                  />
                                );
                              })}
                            </Reorder.Group>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className={cn("mt-2 w-full border-dashed bg-transparent", isMobile && "h-10")}
                              onClick={() => {
                                setPickerQuery("");
                                setPickerOpen(true);
                              }}
                            >
                              <Plus aria-hidden /> Adicionar exercício
                            </Button>
                          </>
                        ) : (
                          <div className="flex flex-col gap-2 py-2">
                            <div className="flex items-center gap-2">
                              <div className="relative flex-1">
                                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                  type="search"
                                  value={pickerQuery}
                                  onChange={(e) => setPickerQuery(e.target.value)}
                                  placeholder="Buscar exercício"
                                  aria-label="Buscar exercício, músculo ou equipamento"
                                  className={cn("pl-8", isMobile && "h-10")}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") e.preventDefault();
                                  }}
                                />
                              </div>
                              <Button
                                type="button"
                                onClick={() => setPickerOpen(false)}
                                variant="link" className="h-10 px-2"
                              >
                                Pronto
                              </Button>
                            </div>

                            <div className="flex max-h-40 flex-col divide-y divide-border/50 overflow-y-auto">
                              {filteredCatalog.length === 0 && (
                                <p role="status" className="py-2 text-xs text-muted-foreground">
                                  Nenhum exercício para “{pickerQuery.trim()}”.
                                </p>
                              )}
                              {filteredCatalog.map((ex) => {
                                const picked = activeSlot.items.some((x) => x.id === ex.id);
                                return (
                                  <ButtonSurface
                                    key={ex.id}
                                    aria-pressed={picked}
                                    onClick={() => toggleExerciseInSlot(ex.id)}
                                    className="flex shrink-0 items-center justify-between gap-2 py-1.5 text-left transition-colors hover:bg-muted/40 [&_svg]:size-3.5"
                                  >
                                    <div className="flex min-w-0 items-center gap-2">
                                      <ExercisePhoto src={ex.frames[0]} className="size-8 rounded-md" />
                                      <div className="min-w-0">
                                        <div className="text-sm font-medium text-foreground">{ex.name}</div>
                                        <div className="text-[11px] text-muted-foreground">
                                          {INITIAL_MUSCLES[ex.primary].name} · {ex.equip}
                                        </div>
                                      </div>
                                    </div>
                                    <span
                                      className={cn(
                                        "flex size-6 shrink-0 items-center justify-center rounded-md",
                                        picked
                                          ? "bg-primary text-primary-foreground"
                                          : "bg-muted text-muted-foreground",
                                      )}
                                    >
                                      {picked ? (
                                        <Check className="size-3.5" aria-hidden />
                                      ) : (
                                        <Plus className="size-3.5" aria-hidden />
                                      )}
                                    </span>
                                  </ButtonSurface>
                                );
                              })}
                            </div>

                            {onRequestCustomExercise && (
                              <Button
                                type="button"
                                onClick={() => {
                                  onOpenChange(false);
                                  onRequestCustomExercise();
                                }}
                                variant="link" size="sm" className="h-auto justify-start rounded-none border-t border-border/60 px-0 pt-2"
                              >
                                Não encontrou? + Criar exercício customizado
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          </div>
          <ModalActions
            onCancel={() => onOpenChange(false)}
            info={`${slots.length} ${slots.length === 1 ? "divisão" : "divisões"} · ${totalExercises} ${totalExercises === 1 ? "exercício" : "exercícios"}`}
          >
            <Button type="submit" size="sm">
              Salvar ficha
            </Button>
          </ModalActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
