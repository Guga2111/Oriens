import { useState, type ComponentProps } from "react";
import { Plus } from "lucide-react";
import { HeaderActions } from "@/components/common/HeaderActions";
import { HeaderSearch } from "@/components/common/HeaderSearch";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CustomExerciseDialog, type CustomExerciseSeed } from "../components/CustomExerciseDialog";
import { ExerciseLibrary } from "../components/ExerciseLibrary";
import { LiveWorkoutMorph } from "../components/LiveWorkoutMorph";
import { CardioSection } from "../components/CardioSection";
import { RoutineEditorDialog } from "../components/RoutineEditorDialog";
import {
  ActiveRoutine,
  OtherRoutines,
  RoutineSwitcher,
  SelectedSession,
  SessionDemos,
  SessionHistory,
  type SlotExercise,
} from "../components/RoutineSections";
import type { ExerciseItem, MuscleId, Routine, SessionRecord } from "../data/healthFixtures";
import type { Routines, SlotPlan } from "../data/useRoutines";

type Subview = "fichas" | "biblioteca";

interface TreinosViewProps {
  isMobile: boolean;
  showSlices: boolean;
  exercises: ExerciseItem[];
  routines: Routines;
  history: SessionRecord[];
  onAddExercise: (ex: ExerciseItem) => void;
  onStartLive: (sessionLabel?: string, plan?: SlotPlan) => void;
  activeSession: string | null;
  liveElapsedSec: number;
  onOpenDemo: (ex: ExerciseItem) => void;
  cardio: ComponentProps<typeof CardioSection>;
}

export function TreinosView({
  isMobile,
  showSlices,
  exercises,
  routines,
  history,
  onAddExercise,
  onStartLive,
  activeSession,
  liveElapsedSec,
  onOpenDemo,
  cardio: cardioProps,
}: TreinosViewProps) {
  const [subview, setSubview] = useState<Subview>("fichas");
  const [editor, setEditor] = useState<{ open: boolean; routine: Routine | null }>({ open: false, routine: null });
  const [search, setSearch] = useState({ open: false, query: "" });
  const [customOpen, setCustomOpen] = useState(false);
  const [customSeed, setCustomSeed] = useState<CustomExerciseSeed>({ name: "", muscle: "BACK" });

  const inLibrary = subview === "biblioteca";
  // No celular, a busca aberta ocupa o lugar das outras ações
  const searchFillsHeader = isMobile && inLibrary && search.open;

  const previews = (routines.plans[routines.slot.id] ?? []).flatMap<SlotExercise>((item) => {
    const ex = exercises.find((e) => e.id === item.id);
    return ex ? [{ ...item, ex }] : [];
  });

  const openCustom = (name = "", muscle: MuscleId = "BACK") => {
    setCustomSeed({ name, muscle });
    setCustomOpen(true);
  };
  const editRoutine = (routine: Routine) => setEditor({ open: true, routine });

  const cardio = showSlices && <CardioSection {...cardioProps} />;
  const sessions = <SessionHistory history={history} isMobile={isMobile} />;

  return (
    <>
      <h1 className="sr-only">Treinos</h1>
      <HeaderActions>
        {inLibrary && (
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
        {!searchFillsHeader && (
          <>
            <SegmentedControl<Subview>
              label="Visão de treinos"
              value={subview}
              onChange={setSubview}
              className={cn(isMobile && "[&>button]:max-md:min-h-0 [&>button]:max-md:min-w-0 [&>button]:max-md:px-2")}
              options={[
                { value: "fichas", label: "Fichas" },
                { value: "biblioteca", label: isMobile ? `Bib. (${exercises.length})` : `Biblioteca (${exercises.length})` },
              ]}
            />
            {!inLibrary && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditor({ open: true, routine: null })}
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

      {inLibrary ? (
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
      ) : isMobile ? (
        <div className="flex flex-col gap-7">
          <SelectedSession routines={routines} previews={previews} onOpenDemo={onOpenDemo} onEdit={editRoutine} onStart={onStartLive} />
          <RoutineSwitcher routines={routines} />
          {cardio}
          {sessions}
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-8 desktop:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <div className="flex flex-col gap-7">
            <ActiveRoutine routines={routines} onEdit={editRoutine} onStart={onStartLive} />
            <OtherRoutines routines={routines} />
            {cardio}
          </div>
          <div className="flex flex-col gap-7">
            <SessionDemos routines={routines} previews={previews} onOpenDemo={onOpenDemo} onSeeAll={() => setSubview("biblioteca")} />
            {sessions}
          </div>
        </div>
      )}

      <RoutineEditorDialog
        open={editor.open}
        onOpenChange={(open) => setEditor((prev) => ({ ...prev, open }))}
        initialRoutine={editor.routine}
        slotExerciseMap={routines.plans}
        exercises={exercises}
        slice2={showSlices}
        onSave={routines.save}
        onRequestCustomExercise={() => {
          setSubview("biblioteca");
          openCustom();
        }}
      />
      <CustomExerciseDialog open={customOpen} seed={customSeed} onOpenChange={setCustomOpen} onCreate={onAddExercise} />
    </>
  );
}
