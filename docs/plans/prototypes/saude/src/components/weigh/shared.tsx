import { useId, useState } from "react";
import { ArrowRight, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SlidingIndicator } from "@/components/ui/sliding-indicator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { TREND_HELP, HelpTip } from "../HelpTip";
import { useViewportModal } from "../ResponsiveModal";
import { fmt1, fmt2 } from "../../data/healthFixtures";

export const KG_MIN = 30;
export const KG_MAX = 250;
const NOTES = ["Em jejum", "Pós-treino", "Jantar salgado", "Retenção"] as const;

export const clampKg = (kg: number) => Math.min(KG_MAX, Math.max(KG_MIN, Math.round(kg * 10) / 10));
/** Vazio ou fora da faixa vira null */
export function parseKg(text: string) {
  const kg = Number(text.replace(",", "."));
  return text.trim() && kg >= KG_MIN && kg <= KG_MAX ? kg : null;
}

/** Número grande e editável, sem caixa em volta */
export const WeightInput = (props: React.ComponentProps<typeof Input>) => (
  <div className="flex items-baseline justify-center">
    {/* Espelha a largura de "kg" para o número ficar no centro */}
    <span className="w-8" aria-hidden />
    <Input
      inputMode="decimal"
      autoComplete="off"
      maxLength={5}
      aria-label="Peso na balança, em quilos"
      className="h-16 w-40 rounded-none border-0 border-b-2 border-transparent bg-transparent px-0 text-center text-5xl font-semibold tabular-nums tracking-tight shadow-none focus-visible:border-primary focus-visible:ring-0 focus-visible:ring-offset-0 max-md:h-16 md:text-5xl"
      {...props}
    />
    <span className="w-8 pl-1.5 text-base text-muted-foreground">kg</span>
  </div>
);

export function compareToLast(kg: number | null, lastKg: number) {
  if (kg === null) return `Última: ${fmt1(lastKg)} kg`;
  const diff = Math.round((kg - lastKg) * 10) / 10;
  if (diff === 0) return `Igual à última, ${fmt1(lastKg)} kg`;
  return `${fmt1(Math.abs(diff))} kg ${diff < 0 ? "a menos" : "a mais"} que a última`;
}

/** Efeito na tendência, em uma linha */
export function TrendChange({ from, to }: { from: number; to: number | null }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border pt-4 text-sm">
      <span className="flex items-center gap-0.5 text-muted-foreground">
        Tendência
        <HelpTip term="tendência">{TREND_HELP}</HelpTip>
      </span>
      <span role="status" className="flex items-center gap-1.5 tabular-nums">
        <span className="text-muted-foreground">{fmt2(from)}</span>
        <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
        <strong className="font-semibold">{to === null ? "—" : `${fmt2(to)} kg`}</strong>
      </span>
    </div>
  );
}

/** Observação opcional: fica recolhida até a pessoa querer */
export function NoteField({ note, onNote }: { note: string; onNote: (note: string) => void }) {
  const { isMobile } = useViewportModal();
  const id = useId();
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)} className={cn("-ml-2 self-start px-2 text-muted-foreground", isMobile && "h-11")}>
        <MessageSquarePlus aria-hidden /> Adicionar observação
      </Button>
    );
  }
  return (
    <div className="flex flex-col gap-2.5">
      <span id={id} className="text-sm font-medium">Observação</span>
      <ToggleGroup type="single" value={note} onValueChange={onNote} aria-labelledby={id} className="relative flex-wrap justify-start gap-1.5">
        <SlidingIndicator className="rounded-lg bg-secondary" />
        {NOTES.map((n) => (
          <ToggleGroupItem
            key={n}
            value={n}
            className={cn("h-8 px-3 text-xs font-normal text-muted-foreground hover:text-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:hover:bg-secondary data-[state=on]:hover:text-foreground", isMobile && "h-10")}
          >
            {n}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Input value={note} onChange={(e) => onNote(e.target.value)} aria-label="Escrever observação" placeholder="Ou escreva" maxLength={120} className={cn(isMobile && "h-11")} />
    </div>
  );
}
