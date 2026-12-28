import { useState } from "react";
import { Check, ChevronDown, ChevronRight, Plus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { Collapse } from "@/components/ui/collapse";
import { SuccessCheck } from "@/components/ui/success-check";
import { cn } from "@/lib/utils";
import { ButtonSurface } from "./ButtonSurface";
import { MealPhoto } from "./MealPhoto";
import { fmtInt, type MealEntry } from "../data/healthFixtures";
import { sumEntries, type DayMeal, type MealStatus } from "../data/mealPlans";

interface MealRowProps {
  name: string;
  meal: DayMeal;
  expanded: boolean;
  isMobile: boolean;
  onExpand: () => void;
  onStatus: (status: MealStatus) => void;
  onAdd: () => void;
  onEdit: (entry: MealEntry) => void;
  onDelete: (id: string) => void;
}

/** Refeição do dia: um toque confirma tudo; abrir permite tirar, trocar ou adicionar */
export function MealRow({ name, meal, expanded, isMobile, onExpand, onStatus, onAdd, onEdit, onDelete }: MealRowProps) {
  const { items, status, adjusted } = meal;
  const total = sumEntries(items);
  const eaten = status === "eaten";
  const skipped = status === "skipped";
  // O que já chega marcado não comemora ao abrir a tela
  const [touched, setTouched] = useState(false);

  if (!items.length && !skipped) {
    return (
      <section aria-label={name} className="flex min-h-14 items-center gap-3 py-2">
        <span className="min-w-0 flex-1 text-sm text-muted-foreground">{name}</span>
        <Button variant="ghost" size="sm" onClick={onAdd} aria-label={`Adicionar em ${name}`} className={cn(isMobile && "h-10")}>
          <Plus aria-hidden /> Adicionar
        </Button>
      </section>
    );
  }

  return (
    <section aria-label={name} className="py-2">
      <div className="flex min-h-12 items-center gap-3">
        <Toggle
          pressed={eaten}
          onPressedChange={(on) => {
            setTouched(true);
            onStatus(on ? "eaten" : "pending");
          }}
          disabled={!items.length}
          aria-label={`Comi: ${name}`}
          className={cn(
            "relative size-8 shrink-0 rounded-full border border-border p-0 text-muted-foreground/60 after:absolute after:-inset-1.5 max-md:min-h-0 max-md:min-w-0",
            "hover:border-positive hover:bg-transparent hover:text-positive",
            "data-[state=on]:border-positive data-[state=on]:bg-positive data-[state=on]:text-background data-[state=on]:hover:bg-positive data-[state=on]:hover:text-background",
          )}
        >
          {eaten && touched ? <SuccessCheck /> : <Check aria-hidden />}
        </Toggle>
        <ButtonSurface
          onClick={onExpand}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-md py-1"
        >
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className={cn("truncate text-sm font-semibold", skipped && "text-muted-foreground")}>{name}</span>
              {adjusted && !skipped && (
                <Badge variant="outline" className="shrink-0 px-1.5 py-0 text-2xs font-medium text-muted-foreground">
                  Ajustada
                </Badge>
              )}
            </span>
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
              {skipped ? "Não comi" : items.map((it) => it.name).join(", ")}
            </span>
          </span>
          {!skipped && (
            <span className={cn("shrink-0 text-sm font-semibold tabular-nums", !eaten && "text-muted-foreground")}>
              {fmtInt(total.kcal)} <span className="text-xs font-normal text-muted-foreground">kcal</span>
            </span>
          )}
          <ChevronDown
            className="t-chevron shrink-0 text-muted-foreground" aria-hidden
          />
        </ButtonSurface>
      </div>

      <Collapse open={expanded} className="-mx-1 px-1">
        <div className="pb-1 pl-11 pt-1">
          {!skipped && (
            <>
              <ul className="divide-y divide-border/60">
                {items.map((it) => (
                  <li key={it.id} className="flex min-h-12 items-center gap-1">
                    <ButtonSurface
                      onClick={() => onEdit(it)}
                      aria-label={`Ajustar ou trocar ${it.name}`}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-md py-1.5"
                    >
                      {it.photo && <MealPhoto src={it.photo} className="size-9" />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm">{it.name}</span>
                        <span className="block truncate text-xs tabular-nums text-muted-foreground">{it.qty}</span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{fmtInt(it.kcal)} kcal</span>
                      {isMobile && <ChevronRight className="shrink-0 text-muted-foreground" aria-hidden />}
                    </ButtonSurface>
                    {!isMobile && (
                      <Button variant="ghost" size="icon" onClick={() => onDelete(it.id)} aria-label={`Remover ${it.name}`}>
                        <X aria-hidden />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
              <p className="pt-1 text-xs tabular-nums text-muted-foreground">
                Proteína {Math.round(total.p)} g · Carbo {Math.round(total.c)} g · Gordura {Math.round(total.g)} g
              </p>
            </>
          )}
          <div className="-ml-2.5 mt-1 flex gap-1">
            <Button variant="ghost" size="sm" onClick={onAdd} aria-label={`Adicionar em ${name}`} className={cn("px-2.5", isMobile && "h-10")}>
              <Plus aria-hidden /> {skipped ? "Comi outra coisa" : "Adicionar"}
            </Button>
            {skipped ? (
              <Button variant="ghost" size="sm" onClick={() => onStatus("pending")} className={cn("px-2.5", isMobile && "h-10")}>
                Voltar ao cardápio
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onStatus("skipped")}
                aria-label={`Não comi: ${name}`}
                className={cn("px-2.5 text-muted-foreground", isMobile && "h-10")}
              >
                Não comi
              </Button>
            )}
          </div>
        </div>
      </Collapse>
    </section>
  );
}
