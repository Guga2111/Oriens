import { useId, useRef, type ReactNode } from "react";
import { CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useViewportModal } from "./ResponsiveModal";

const TIP_WIDTH = 256;
const GAP = 8;

/**
 * Micro-ajuda para siglas (tendência, RIR, tipo de série), acessível por toque e teclado.
 * Usa a Popover API nativa: Esc, clique fora e aria-expanded ficam por conta do navegador.
 */
export function HelpTip({
  term,
  children,
  className,
}: {
  term: string;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  const tipRef = useRef<HTMLDivElement>(null);
  const { isMobile, portalContainer } = useViewportModal();

  // Posiciona antes de o navegador abrir o popover (a ativação nativa ocorre após o onClick)
  const place = (e: React.MouseEvent<HTMLButtonElement>) => {
    const tip = tipRef.current;
    if (!tip) return;
    const rect = e.currentTarget.getBoundingClientRect();
    // No celular o limite é a tela do app, não a janela do navegador
    const bounds = isMobile && portalContainer ? portalContainer.getBoundingClientRect() : { left: 0, right: window.innerWidth };
    const left = Math.max(bounds.left + 2 * GAP, Math.min(rect.left - GAP, bounds.right - TIP_WIDTH - 2 * GAP));
    const openUp = rect.bottom > window.innerHeight * 0.7;
    tip.style.left = `${left}px`;
    tip.style.top = openUp ? "auto" : `${rect.bottom + GAP}px`;
    tip.style.bottom = openUp ? `${window.innerHeight - rect.top + GAP}px` : "auto";
  };

  // O React 18 repassa estes atributos ao DOM, mas ainda não os tipa
  const triggerAttrs = { popovertarget: id };
  const tipAttrs = { popover: "auto" };

  return (
    <>
      <Button
        type="button"
        {...triggerAttrs}
        onClick={place}
        aria-label={`O que significa ${term}?`}
        variant="ghost" size="icon" className={cn("relative size-5 shrink-0 rounded-full after:absolute after:-inset-3 max-md:min-h-0 max-md:min-w-0 [&_svg]:size-3.5", className)}
      >
        <CircleHelp className="size-3.5" aria-hidden />
      </Button>
      <div
        {...tipAttrs}
        id={id}
        ref={tipRef}
        style={{ width: TIP_WIDTH, margin: 0, inset: "auto" }}
        className="whitespace-normal rounded-lg border border-border bg-popover p-3 text-left text-xs font-normal leading-relaxed text-popover-foreground shadow-lg"
      >
        {children}
      </div>
    </>
  );
}

export const TREND_HELP =
  "A tendência é uma média do seu peso que dá mais valor aos dias recentes. Ela suaviza oscilações de água e sal, por isso muda bem menos que a balança.";
