import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useViewportModal } from "./ResponsiveModal";
import type { HealthRoute } from "../data/healthFixtures";

export interface TourStep {
  /** Também é o alvo: `data-tour="<id>"` */
  id: string;
  route: HealthRoute;
  title: string;
  description: string;
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 6;
const GAP = 12;

const HEALTH_TOUR: readonly TourStep[] = [
  { id: "resumo", route: "resumo", title: "Resumo: como está o seu dia", description: "Comida, água, treino e peso de hoje em uma tela. É por aqui que você começa." },
  { id: "treinos", route: "treinos", title: "Treinos: sua ficha pronta", description: "Veja o próximo treino e comece por aqui. A carga da última vez já vem preenchida." },
  { id: "dieta-metas", route: "dieta", title: "Dieta: quanto falta hoje", description: "Calorias, macros e água seguem as metas que você definiu." },
  { id: "dieta-check", route: "dieta", title: "Dieta: marque o que comeu", description: "O cardápio do dia já vem montado. Toque no check da refeição e, se algo mudou, abra para trocar." },
  { id: "evolucao", route: "evolucao", title: "Evolução: seu caminho até a meta", description: "Compare peso, comida e treino ao longo do tempo. As metas também são editadas aqui." },
];

/**
 * Versão do GuidedTour de Hábitos que percorre as abas: troca de rota a cada passo, mede dentro da área do app
 * (inclusive na moldura do celular) e usa o Dialog do Radix para prender e devolver o foco.
 */
export function GuidedTour({ open, onRoute, onClose }: { open: boolean; onRoute: (route: HealthRoute) => void; onClose: () => void }) {
  const { portalContainer } = useViewportModal();
  const [index, setIndex] = useState(0);
  const [target, setTarget] = useState<Box | null>(null);
  const [cardStyle, setCardStyle] = useState({ top: 0, left: 0, width: 320 });
  const cardRef = useRef<HTMLDivElement>(null);
  const step = HEALTH_TOUR[index];
  const isLast = index === HEALTH_TOUR.length - 1;

  const measure = useCallback(() => {
    if (!portalContainer) return;
    const frame = portalContainer.getBoundingClientRect();
    // O recorte posicionado começa dentro da borda da moldura
    const originX = frame.left + portalContainer.clientLeft;
    const originY = frame.top + portalContainer.clientTop;
    const W = portalContainer.clientWidth;
    const H = portalContainer.clientHeight;
    const width = Math.min(340, W - GAP * 2);
    const cardH = cardRef.current?.offsetHeight ?? 190;
    const bounds = portalContainer.querySelector(`[data-tour="${step.id}"]`)?.getBoundingClientRect();
    if (!bounds?.height) {
      setTarget(null);
      setCardStyle({ width, left: (W - width) / 2, top: (H - cardH) / 2 });
      return;
    }
    const top = Math.max(PAD, bounds.top - originY - PAD);
    const left = Math.max(PAD, bounds.left - originX - PAD);
    const bottom = Math.min(H - PAD, bounds.bottom - originY + PAD);
    const right = Math.min(W - PAD, bounds.right - originX + PAD);
    setTarget({ top, left, width: right - left, height: bottom - top });
    const below = bottom + GAP;
    const above = top - GAP - cardH;
    setCardStyle({
      width,
      left: Math.min(W - width - GAP, Math.max(GAP, left)),
      top: below + cardH + GAP <= H ? below : above >= GAP ? above : H - cardH - GAP,
    });
  }, [portalContainer, step.id]);

  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  useEffect(() => {
    if (open) onRoute(step.route);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- troca de aba só quando o passo muda
  }, [open, step.route]);

  useLayoutEffect(() => {
    if (!open || !portalContainer) return;
    // A aba nova monta e anima por alguns quadros; acompanha até assentar
    let frame = 0;
    let scrolled: Element | null = null;
    const until = performance.now() + 900;
    const follow = () => {
      const element = portalContainer.querySelector(`[data-tour="${step.id}"]`);
      if (element && element !== scrolled) {
        scrolled = element;
        element.scrollIntoView({ block: "nearest" });
      }
      measure();
      if (performance.now() < until) frame = requestAnimationFrame(follow);
    };
    follow();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, portalContainer, step.id, measure]);

  const move = (delta: number) => setIndex((i) => Math.min(HEALTH_TOUR.length - 1, Math.max(0, i + delta)));

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal container={portalContainer ?? undefined}>
        <div aria-hidden className="absolute inset-0 z-50 overflow-hidden">
          <div
            data-tour-spotlight=""
            className={cn("absolute rounded-lg transition-all duration-200 motion-reduce:transition-none", target && "ring-2 ring-primary")}
            style={{ ...(target ?? { top: 0, left: 0, width: 0, height: 0 }), boxShadow: "0 0 0 9999px hsl(0 0% 0% / 0.6)" }}
          />
        </div>
        <DialogPrimitive.Content
          ref={cardRef}
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            cardRef.current?.focus({ preventScroll: true });
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") move(1);
            if (e.key === "ArrowLeft") move(-1);
          }}
          className="absolute z-50 rounded-xl border bg-card p-4 text-card-foreground shadow-lg transition-[top,left] duration-200 focus:outline-none motion-reduce:transition-none"
          style={cardStyle}
        >
          <div aria-live="polite" className="pr-9">
            <p className="text-xs tabular-nums text-muted-foreground">
              {index + 1} de {HEALTH_TOUR.length}
            </p>
            <DialogPrimitive.Title className="mt-1 text-sm font-semibold">{step.title}</DialogPrimitive.Title>
            <DialogPrimitive.Description className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{step.description}</DialogPrimitive.Description>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Fechar tour" onClick={onClose} className="absolute right-2 top-2 text-muted-foreground max-md:min-h-0 max-md:min-w-0">
            <X aria-hidden />
          </Button>
          <div className="mt-4 flex items-center justify-between gap-2">
            {index === 0 ? (
              <Button type="button" variant="ghost" size="sm" className="-ml-2 h-9 text-muted-foreground" onClick={onClose}>
                Pular
              </Button>
            ) : (
              <Button type="button" variant="ghost" size="sm" className="-ml-2 h-9" onClick={() => move(-1)}>
                <ChevronLeft aria-hidden /> Anterior
              </Button>
            )}
            <Button type="button" size="sm" className="h-9" onClick={() => (isLast ? onClose() : move(1))}>
              {isLast ? "Concluir" : <>Próximo <ChevronRight aria-hidden /></>}
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
