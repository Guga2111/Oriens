import { useState } from "react";
import { ChevronRight, Dumbbell, Play, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonSurface } from "./ButtonSurface";
import { cn } from "@/lib/utils";
import { fmtClock, shortSessionName } from "../data/healthFixtures";
import { FREE_SESSION } from "../data/workout";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "./dialogFocus";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./ResponsiveModal";

/** Versão mobile do LiveWorkoutMorph: a escolha de sessão sobe da base, em linhas altas ao alcance do polegar. */
export function LiveWorkoutSheet({
  label,
  activeSession,
  elapsedSec,
  onStartSession,
  className,
}: {
  label: string;
  activeSession: string | null;
  elapsedSec: number;
  onStartSession: (sessionLabel?: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const options = [
    ...(activeSession
      ? [
          {
            session: activeSession,
            title: `Continuar ${shortSessionName(activeSession)}`,
            detail: `Em andamento · ${fmtClock(elapsedSec)}`,
            icon: Play,
          },
        ]
      : []),
    { session: "Push A — Peito, Ombro e Tríceps", title: "Push A · Peito e Ombro", detail: "3 exercícios · ~52 min", icon: Dumbbell },
    ...(activeSession === FREE_SESSION
      ? []
      : [{ session: FREE_SESSION, title: "Treino livre", detail: "Escolha os exercícios na hora", icon: Zap }]),
  ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className={cn("h-7 gap-1.5 px-2.5 text-xs max-md:min-h-0 max-md:min-w-0", className)}>
          <Play className="size-3.5 fill-current" aria-hidden />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent onOpenAutoFocus={focusDialogTitle}>
        <DialogHeader className="pr-10">
          <DialogTitle {...dialogTitleProps} className={dialogTitleFocusCls}>
            Treino ao vivo
          </DialogTitle>
          <DialogDescription>
            {activeSession ? "Continue de onde parou ou comece outra sessão." : "Escolha a sessão de hoje."}
          </DialogDescription>
        </DialogHeader>
        <ul className="-mx-2 flex flex-col gap-1">
          {options.map((opt, i) => {
            const current = i === 0 && Boolean(activeSession);
            return (
              <li key={opt.session}>
                <ButtonSurface
                  onClick={() => {
                    setOpen(false);
                    onStartSession(opt.session);
                  }}
                  className={cn(
                    "flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                    current ? "bg-primary/10 hover:bg-primary/15" : "hover:bg-accent",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-lg",
                      current ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                    )}
                  >
                    <opt.icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{opt.title}</span>
                    <span className="block text-xs tabular-nums text-muted-foreground">{opt.detail}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </ButtonSurface>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
