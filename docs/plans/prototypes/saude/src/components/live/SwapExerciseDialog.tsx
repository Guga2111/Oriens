import { Link2, TrendingDown, Trash2, Unlink2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { INITIAL_MUSCLES, type ExerciseItem } from "../../data/healthFixtures";
import type { LiveExercise } from "../../views/LiveWorkoutView";
import { ButtonSurface } from "../ButtonSurface";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "../dialogFocus";
import { EmptyResult } from "../EmptyResult";
import { ExercisePhoto } from "../ExercisePhoto";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, useViewportModal } from "../ResponsiveModal";

/** Mesmo músculo primário; se não houver, o que está fora do treino, com quem trabalha o músculo primeiro */
function alternativesFor(target: LiveExercise, session: LiveExercise[], library: ExerciseItem[]) {
  const others = library.filter((e) => e.id !== target.id);
  const same = others.filter((e) => e.primary === target.primary);
  if (same.length) return { fallback: false, items: same };
  const hits = (e: ExerciseItem) => Number(e.secondary.includes(target.primary));
  return {
    fallback: true,
    items: others.filter((e) => !session.some((item) => item.id === e.id)).sort((a, b) => hits(b) - hits(a)),
  };
}

interface SwapExerciseDialogProps {
  target: LiveExercise | null;
  session: LiveExercise[];
  library: ExerciseItem[];
  onClose: () => void;
  onSwap: (ex: ExerciseItem) => void;
  onRemove: () => void;
  /** Superset e drop set na hora, só neste treino */
  setup?: {
    joinName?: string;
    onJoin: () => void;
    onLeave?: () => void;
    onDrop?: () => void;
  };
}

export function SwapExerciseDialog({ target, onClose, ...rest }: SwapExerciseDialogProps) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent onOpenAutoFocus={focusDialogTitle} className="max-w-md overflow-hidden">
        {target && <SwapOptions target={target} {...rest} />}
      </DialogContent>
    </Dialog>
  );
}

function SwapOptions({ target, session, library, onSwap, onRemove, setup }: Omit<SwapExerciseDialogProps, "onClose" | "target"> & { target: LiveExercise }) {
  const { isMobile } = useViewportModal();
  const { fallback, items } = alternativesFor(target, session, library);
  const muscle = INITIAL_MUSCLES[target.primary].name;
  const actionCls = cn("justify-start text-muted-foreground", isMobile && "h-11");
  return (
    <>
      <DialogHeader className="pr-8">
        <DialogTitle {...dialogTitleProps} className={cn("leading-snug", dialogTitleFocusCls)}>
          Substituir {target.name}
        </DialogTitle>
        <DialogDescription>
          {fallback ? `Não há outro exercício de ${muscle} na biblioteca. Estas são outras opções fora do treino de hoje.` : `Outros exercícios de ${muscle}.`}
        </DialogDescription>
      </DialogHeader>
      <div className={cn("flex flex-col divide-y divide-border overflow-y-auto", setup ? "max-h-[36vh]" : "max-h-[52vh]")}>
        {items.length === 0 && (
          <EmptyResult title="Nenhuma alternativa disponível" description="Todos os exercícios da biblioteca já estão neste treino. Crie outro em Treinos → Biblioteca." />
        )}
        {items.map((alt) => (
          <ButtonSurface key={alt.id} onClick={() => onSwap(alt)} className="flex shrink-0 items-center gap-3 px-1 py-2.5 text-left transition-colors hover:bg-accent">
            <ExercisePhoto src={alt.frames[0]} className="size-12 rounded-lg" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-foreground">{alt.name}</span>
              <span className="block text-xs text-muted-foreground">
                {fallback && `${INITIAL_MUSCLES[alt.primary].name} · `}
                {alt.equip} · PR {alt.pr}
              </span>
            </span>
          </ButtonSurface>
        ))}
      </div>
      <div className={cn("flex flex-col", setup && "border-t border-border pt-2")}>
        {setup?.joinName && (
          <Button type="button" variant="ghost" className={actionCls} onClick={setup.onJoin}>
            <Link2 aria-hidden />
            Fazer superset com {setup.joinName}
          </Button>
        )}
        {setup?.onLeave && (
          <Button type="button" variant="ghost" className={actionCls} onClick={setup.onLeave}>
            <Unlink2 aria-hidden />
            Tirar do superset
          </Button>
        )}
        {setup?.onDrop && (
          <Button type="button" variant="ghost" className={actionCls} onClick={setup.onDrop}>
            <TrendingDown aria-hidden />
            Fazer drop set na próxima série
          </Button>
        )}
        <Button type="button" variant="ghost" className={actionCls} onClick={onRemove}>
          <Trash2 aria-hidden />
          Tirar do treino
        </Button>
      </div>
    </>
  );
}
