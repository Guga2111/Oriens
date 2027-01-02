import * as React from "react";

import { cn } from "@/lib/utils";
import { CheckPath } from "@/components/ui/success-check";

export type StepState = "complete" | "current" | "upcoming";

/** Número de uma etapa, que vira check ao ser concluída. O nome e o estado ficam no texto ou no rótulo do item. */
function StepMark({ state, children, className }: { state: StepState; children: React.ReactNode; className?: string }) {
  // Só a mudança anima: uma etapa que já chega concluída aparece pronta
  const [initial] = React.useState(state);
  const [moved, setMoved] = React.useState(false);
  if (state !== initial && !moved) setMoved(true);

  return (
    <span
      aria-hidden
      data-state={state}
      data-animate={moved || undefined}
      className={cn(
        "t-step flex size-5 shrink-0 items-center justify-center rounded-full text-2xs font-semibold tabular-nums",
        state === "complete" && "bg-positive text-background",
        state === "current" && "bg-primary text-primary-foreground",
        state === "upcoming" && "bg-muted text-muted-foreground",
        className,
      )}
    >
      {state === "complete" ? <CheckPath className="size-3" /> : children}
    </span>
  );
}

/** Ligação entre duas etapas, que enche quando a anterior termina */
function StepLine({ filled, className }: { filled: boolean; className?: string }) {
  return (
    <span aria-hidden data-filled={filled} className={cn("t-step-line h-0.5 w-3 shrink-0 overflow-hidden rounded-sm bg-border text-positive", className)}>
      <span />
    </span>
  );
}

export { StepLine, StepMark };
