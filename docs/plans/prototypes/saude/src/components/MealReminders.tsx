import { useState } from "react";
import { Bell, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonSurface } from "./ButtonSurface";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ResponsiveModal";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "./dialogFocus";
import { cn } from "@/lib/utils";
import type { MealReminder } from "../data/mealPlans";

/** Provisório: mostra o aviso da Dieta no header até a nova central de notificações do Oriens existir */
export function MealReminders({ reminders, onOpenDay }: { reminders: MealReminder[]; onOpenDay: (day: string) => void }) {
  const [open, setOpen] = useState(false);
  const count = reminders.reduce((sum, r) => sum + r.meals.length, 0);
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        aria-label={count ? `Notificações: ${count} ${count === 1 ? "refeição" : "refeições"} sem marcar` : "Notificações"}
        className="relative size-7 after:absolute after:-inset-1.5 max-md:min-h-0 max-md:min-w-0"
      >
        <Bell aria-hidden />
        {count > 0 && <span className="absolute right-0.5 top-0.5 size-2 rounded-full bg-primary ring-2 ring-background" aria-hidden />}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          onOpenAutoFocus={focusDialogTitle}
          className="flex w-[calc(100%-1.5rem)] max-w-sm flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0"
        >
          <DialogHeader className="space-y-0 border-b border-border/60 py-4 pl-5 pr-14">
            <DialogTitle {...dialogTitleProps} className={cn("text-base font-semibold leading-5", dialogTitleFocusCls)}>
              Notificações
            </DialogTitle>
            <DialogDescription className="sr-only">Refeições do cardápio que ficaram sem marcar</DialogDescription>
          </DialogHeader>
          {count === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">Nenhuma refeição para marcar.</p>
          ) : (
            <ul className="divide-y divide-border/60 px-5 pb-3">
              {reminders.map((r) => (
                <li key={r.day}>
                  <ButtonSurface
                    onClick={() => {
                      setOpen(false);
                      onOpenDay(r.day);
                    }}
                    className="flex w-full items-center gap-3 py-3.5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">
                        {r.meals.length === 1 ? `${r.meals[0]} sem marcar` : `${r.meals.length} refeições sem marcar`}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{r.label}</span>
                    </span>
                    <ChevronRight className="shrink-0 text-muted-foreground" aria-hidden />
                  </ButtonSurface>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
