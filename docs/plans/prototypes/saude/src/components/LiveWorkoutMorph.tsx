import { useEffect, useId, useRef, useState } from "react";
import { Dumbbell, Play, Plus, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonSurface } from "./ButtonSurface";
import { cn } from "@/lib/utils";
import { fmtClock, shortSessionName } from "../data/healthFixtures";
import { FREE_SESSION } from "../data/workout";
import { LiveWorkoutSheet } from "./LiveWorkoutSheet";

/* ══ Transitions.dev — Dropdown menu morph ═════════════════
   Baseado na receita oficial Jakubantalik/transitions.dev
   (transitions/dropdown-menu-morph.md), adaptado aos tokens
   semânticos do Oriens para abrir o Modo Treino ao Vivo.
   Width, height e border-radius fazem morph da pílula/botão
   para o painel de escolha de sessão com ease-out suave na
   abertura e cross-fade com blur(2px). */

const MORPH_STYLES = `
.t-live-morph-anchor {
  position: relative;
  display: inline-flex;
  justify-content: flex-end;
  z-index: 30;
}
.t-live-morph {
  --morph-open-dur: 350ms;
  --morph-close-dur: 250ms;
  --morph-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --morph-close-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --morph-fade-dur: 200ms;
  --morph-slide: 36px;
  --morph-scale: 0.97;
  --morph-blur: 2px;

  position: relative;
  width: 128px;
  height: 28px;
  border-radius: 8px;
  overflow: hidden;
  background: hsl(var(--primary));
  color: hsl(var(--primary-foreground));
  border: 1px solid hsl(var(--primary));
  transition:
    width var(--morph-close-dur) var(--morph-close-ease),
    height var(--morph-close-dur) var(--morph-close-ease),
    border-radius var(--morph-close-dur) var(--morph-close-ease),
    background-color var(--morph-close-dur) var(--morph-close-ease),
    border-color var(--morph-close-dur) var(--morph-close-ease),
    box-shadow var(--morph-close-dur) var(--morph-close-ease);
}
.t-live-morph[data-open="true"] {
  position: absolute;
  top: 0;
  right: 0;
  width: 286px;
  height: 214px;
  border-radius: 16px;
  background: hsl(var(--popover));
  color: hsl(var(--popover-foreground));
  border-color: hsl(var(--border));
  box-shadow: 0 16px 38px -12px hsl(0 0% 0% / 0.28), 0 4px 12px -4px hsl(0 0% 0% / 0.12);
  transition:
    width var(--morph-open-dur) var(--morph-ease),
    height var(--morph-open-dur) var(--morph-ease),
    border-radius var(--morph-open-dur) var(--morph-ease),
    background-color var(--morph-fade-dur) var(--morph-close-ease),
    border-color var(--morph-fade-dur) var(--morph-close-ease),
    box-shadow var(--morph-open-dur) var(--morph-ease);
}
.t-live-morph[data-open="true"][data-session="false"] {
  height: 156px;
}
.t-live-morph[data-align="left"][data-open="true"] {
  right: auto;
  left: 0;
}
.t-live-morph-trigger {
  position: absolute;
  inset: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 10px;
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition:
    opacity var(--morph-fade-dur) var(--morph-close-ease),
    transform var(--morph-open-dur) var(--morph-close-ease),
    filter var(--morph-fade-dur) var(--morph-close-ease);
}
.t-live-morph[data-open="true"] .t-live-morph-trigger {
  opacity: 0;
  transform: translateX(calc(-1 * var(--morph-slide))) scale(var(--morph-scale));
  filter: blur(var(--morph-blur));
  pointer-events: none;
}
.t-live-morph-menu {
  position: absolute;
  inset: 0;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  opacity: 0;
  transform: translateX(var(--morph-slide)) scale(var(--morph-scale));
  filter: blur(var(--morph-blur));
  pointer-events: none;
  transition:
    opacity var(--morph-fade-dur) var(--morph-close-ease),
    transform var(--morph-open-dur) var(--morph-close-ease),
    filter var(--morph-fade-dur) var(--morph-close-ease);
}
.t-live-morph[data-open="true"] .t-live-morph-menu {
  opacity: 1;
  transform: translateX(0) scale(1);
  filter: blur(0);
  pointer-events: auto;
}
@media (prefers-reduced-motion: reduce) {
  .t-live-morph, .t-live-morph-trigger, .t-live-morph-menu { transition: none !important; }
}
`;

if (typeof document !== "undefined" && !document.getElementById("oriens-t-live-morph")) {
  const s = document.createElement("style");
  s.id = "oriens-t-live-morph";
  s.textContent = MORPH_STYLES;
  document.head.appendChild(s);
}

interface LiveWorkoutMorphProps {
  label?: string;
  align?: "left" | "right";
  compact?: boolean;
  /** Sessão em andamento; null quando não há treino ativo */
  activeSession: string | null;
  elapsedSec: number;
  onStartSession: (sessionLabel?: string) => void;
  className?: string;
}

/** Dropdown com morph no desktop; no mobile (compact) a mesma escolha abre como sheet */
export function LiveWorkoutMorph(props: LiveWorkoutMorphProps) {
  return props.compact ? <LiveWorkoutSheet {...props} label={props.label ?? "Ao vivo"} /> : <LiveWorkoutDropdown {...props} />;
}

function LiveWorkoutDropdown({
  label = "Treino ao vivo",
  align = "right",
  activeSession,
  elapsedSec,
  onStartSession,
  className,
}: LiveWorkoutMorphProps) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const isFree = activeSession === FREE_SESSION;

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>("[data-session-option]")?.focus({ preventScroll: true });
    const onDown = (e: MouseEvent) => {
      if (anchorRef.current && !anchorRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (sessionLabel?: string) => {
    setOpen(false);
    onStartSession(sessionLabel);
  };

  return (
    <div
      ref={anchorRef}
      className={cn("t-live-morph-anchor", "h-7 w-[128px]", className)}
    >
      <div
        className="t-live-morph"
        data-open={open ? "true" : "false"}
        data-align={align}
        data-session={activeSession && !isFree ? "true" : "false"}
      >
        <Button
          ref={triggerRef}
          type="button"
          variant="default" size="sm" className="t-live-morph-trigger focus-visible:ring-inset focus-visible:ring-offset-0 max-md:min-h-0"
          aria-expanded={open}
          aria-controls={menuId}
          tabIndex={open ? -1 : 0}
          onClick={() => setOpen(true)}
        >
          <Play className="fill-current" />
          <span>{label}</span>
        </Button>

        {/* Fechado, o painel fica inert: fora do Tab e do leitor de tela (React 18 ainda não tipa o atributo) */}
        <div
          ref={menuRef}
          id={menuId}
          className="t-live-morph-menu"
          role="group"
          aria-label="Abrir modo treino ao vivo"
          {...(open ? {} : { inert: "" })}
        >
          <div className="flex items-center justify-between pb-1">
            <span className="text-xs font-semibold text-foreground">Abrir Treino ao Vivo</span>
            <Button
              type="button"
              onClick={close}
              aria-label="Fechar menu"
              variant="ghost" size="icon" className="size-6 max-md:min-h-0 max-md:min-w-0"
            >
              <X />
            </Button>
          </div>

          {activeSession && (
            <ButtonSurface
              data-session-option
              onClick={() => pick(activeSession)}
              className="flex items-center gap-2.5 rounded-lg border border-primary/35 bg-primary/10 px-2.5 py-2 text-left transition-colors hover:bg-primary/15 [&_svg]:size-3.5"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Play className="size-3.5 fill-current" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-foreground">Continuar {shortSessionName(activeSession)}</div>
                <div className="truncate text-2xs tabular-nums text-muted-foreground">
                  Em andamento · {fmtClock(elapsedSec)}
                </div>
              </div>
            </ButtonSurface>
          )}

          <ButtonSurface
            data-session-option
            onClick={() => pick("Push A — Peito, Ombro e Tríceps")}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-accent [&_svg]:size-4"
          >
            <Dumbbell className="size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-foreground">Push A · Peito e Ombro</div>
              <div className="text-2xs text-muted-foreground">3 exercícios · ~52 min</div>
            </div>
          </ButtonSurface>

          {!isFree && <ButtonSurface
            data-session-option
            onClick={() => pick(FREE_SESSION)}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-accent [&_svg]:size-4"
          >
            <Zap className="size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-foreground">Treino livre</div>
              <div className="text-2xs text-muted-foreground">Escolha os exercícios na hora</div>
            </div>
            <Plus className="size-3.5 text-muted-foreground" />
          </ButtonSurface>}
        </div>
      </div>
    </div>
  );
}
