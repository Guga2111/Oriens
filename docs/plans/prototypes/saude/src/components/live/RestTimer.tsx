import { Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmtClock } from "../../data/healthFixtures";
import type { LiveWorkout } from "../../data/useLiveWorkout";

/** Descanso entre séries, ao alcance do polegar */
export function RestTimer({ rest, isMobile }: { rest: LiveWorkout["rest"]; isMobile: boolean }) {
  if (rest.sec <= 0) return null;
  const actions = [
    { label: "−15 s", run: () => rest.adjust(-15) },
    { label: "+15 s", run: () => rest.adjust(15) },
    { label: "Pular", run: rest.skip },
  ];
  return (
    <div
      role="timer"
      aria-label="Descanso entre séries"
      className="absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-30 flex w-[min(30rem,calc(100%-1.25rem))] -translate-x-1/2 items-center gap-2 overflow-hidden rounded-lg border border-border bg-popover px-3.5 py-2.5 text-popover-foreground shadow-lg"
    >
      <div className="absolute inset-x-0 top-0 h-0.5 bg-muted">
        <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${Math.max(0, (rest.sec / Math.max(1, rest.total)) * 100)}%` }} />
      </div>
      <Timer className="size-4 shrink-0 text-primary" aria-hidden />
      <span className="min-w-14 text-lg font-semibold tabular-nums">{fmtClock(rest.sec)}</span>
      {!isMobile && <span className="text-xs text-muted-foreground">Descanso</span>}
      <div className="ml-auto flex items-center gap-1.5">
        {actions.map(({ label, run }) => (
          <Button key={label} type="button" onClick={run} variant="secondary" size="sm" className="h-10 px-3">
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
}
