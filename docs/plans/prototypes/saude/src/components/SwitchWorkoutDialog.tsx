import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { shortSessionName } from "../data/healthFixtures";
import type { LiveWorkout } from "../data/useLiveWorkout";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "./dialogFocus";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ResponsiveModal";

/** Começar outro treino encerra o que está em andamento: nunca sem perguntar */
export function SwitchWorkoutDialog({ live }: { live: LiveWorkout }) {
  const { pending, name, totals } = live;
  const current = shortSessionName(name);
  const next = shortSessionName(pending?.name ?? "");
  const { done } = totals;
  return (
    <Dialog open={pending !== null} onOpenChange={(open) => !open && live.cancelSwitch()}>
      <DialogContent onOpenAutoFocus={focusDialogTitle} className="w-[calc(100%-1.5rem)] max-w-sm rounded-2xl">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle {...dialogTitleProps} className={cn("leading-snug", dialogTitleFocusCls)}>
            {current} ainda está em andamento
          </DialogTitle>
          <DialogDescription>
            {done > 0
              ? `Para começar ${next}, ${current} é encerrado com ${done === 1 ? "a série que você fez" : `as ${done} séries que você fez`}.`
              : `Nenhuma série foi feita ainda. Para começar ${next}, ${current} é descartado.`}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Button className="h-10" onClick={live.cancelSwitch}>
            Ficar em {current}
          </Button>
          <Button variant="outline" className="h-10" onClick={live.confirmSwitch}>
            {done > 0 ? `Salvar e começar ${next}` : `Descartar e começar ${next}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
