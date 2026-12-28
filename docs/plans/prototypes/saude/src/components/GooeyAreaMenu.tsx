import { useId, type ComponentType } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { ButtonSurface } from "./ButtonSurface";
import { cn } from "@/lib/utils";
import { useViewportModal } from "./ResponsiveModal";

export interface AreaOption<T extends string> {
  id: T;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

/** Centro do botão de menu na barra do app (px-3 + size-9 em h-top-bar): as bolhas nascem dele */
const ORIGIN = { x: 30, y: 20 };
const RADIUS = 214;
const BUBBLE = 46;
/** Menor que a barra de 40px, para não encostar no topo da tela */
const CLOSE = 32;
const START_DEG = 6;
// 90° deixa a última bolha no mesmo eixo vertical do botão
const END_DEG = 90;
const BUBBLE_BG = "bg-popover dark:bg-accent";
const SPRING = { type: "spring", stiffness: 340, damping: 26, mass: 0.8 } as const;

function bubbleOffset(index: number, total: number) {
  const deg = START_DEG + ((END_DEG - START_DEG) * index) / Math.max(1, total - 1);
  const rad = (deg * Math.PI) / 180;
  // Rótulo sempre para fora do arco, para não cair sobre a bolha vizinha
  return { x: Math.cos(rad) * RADIUS, y: Math.sin(rad) * RADIUS, labelSide: deg < 60 ? ("right" as const) : ("bottom" as const) };
}

const centered = (size: number) => ({
  left: ORIGIN.x - size / 2,
  top: ORIGIN.y - size / 2,
  width: size,
  height: size,
});

interface GooeyAreaMenuProps<T extends string> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  areas: readonly AreaOption<T>[];
  current: T;
  /** `at` é o centro da bolha tocada, de onde parte a transição para a nova área */
  onSelect: (id: T, at: { x: number; y: number }) => void;
}

/**
 * Menu gooey de áreas do Oriens (mobile). As bolhas se descolam do botão como gotas.
 * O filtro SVG age só na camada de fundo; ícones, rótulos e foco ficam numa camada nítida por cima.
 */
export function GooeyAreaMenu<T extends string>({ open, onOpenChange, areas, current, onSelect }: GooeyAreaMenuProps<T>) {
  const { portalContainer } = useViewportModal();
  const reduced = useReducedMotion();
  const filterId = `goo-${useId().replace(/:/g, "")}`;

  const motionFor = (index: number) => {
    const { x, y } = bubbleOffset(index, areas.length);
    const target = { x, y };
    if (reduced) {
      return { initial: { ...target, opacity: 0 }, animate: { ...target, opacity: 1 }, exit: { ...target, opacity: 0 } };
    }
    return {
      initial: { x: 0, y: 0, scale: 0.6 },
      animate: { ...target, scale: 1, transition: { ...SPRING, delay: index * 0.028 } },
      exit: { x: 0, y: 0, scale: 0.6, transition: { duration: 0.2, ease: [0.4, 0, 1, 1] as const, delay: index * 0.012 } },
    };
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Trigger
        aria-label="Trocar de área"
        className="relative flex size-9 items-center justify-center rounded-lg text-foreground transition-colors after:absolute after:-inset-1 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Menu className="size-4" aria-hidden />
      </DialogPrimitive.Trigger>

      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount container={portalContainer ?? undefined}>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                // eslint-disable-next-line no-restricted-syntax -- shadcn-exception: véu preto, igual ao Dialog do shadcn
                className="absolute inset-0 z-50 bg-black/75"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              />
            </DialogPrimitive.Overlay>

            {/* Sem dimensão própria: tocar entre as bolhas conta como tocar fora e fecha o menu */}
            <DialogPrimitive.Content
              forceMount
              aria-describedby={undefined}
              onOpenAutoFocus={(e) => {
                e.preventDefault();
                (e.currentTarget as HTMLElement).querySelector<HTMLElement>("[aria-current]")?.focus({ preventScroll: true });
              }}
              className="absolute left-0 top-[env(safe-area-inset-top)] z-50 size-0 focus:outline-none"
            >
              <DialogPrimitive.Title className="sr-only">Trocar de área</DialogPrimitive.Title>

              <svg aria-hidden className="absolute size-0">
                <filter id={filterId}>
                  <feGaussianBlur in="SourceGraphic" stdDeviation="9" result="blur" />
                  <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo" />
                  <feComposite in="SourceGraphic" in2="goo" operator="atop" />
                </filter>
              </svg>

              <div aria-hidden className="pointer-events-none absolute left-0 top-0 size-[300px]" style={{ filter: `url(#${filterId})` }}>
                <motion.span
                  className={cn("absolute rounded-full", BUBBLE_BG)}
                  style={centered(CLOSE)}
                  exit={{ opacity: 0, transition: { delay: 0.16, duration: 0.08 } }}
                />
                {areas.map((area, i) => (
                  <motion.span
                    key={area.id}
                    {...motionFor(i)}
                    style={centered(BUBBLE)}
                    className={cn("absolute rounded-full", area.id === current ? "bg-primary" : BUBBLE_BG)}
                  />
                ))}
              </div>

              <DialogPrimitive.Close
                aria-label="Fechar"
                style={centered(CLOSE)}
                className="absolute flex items-center justify-center rounded-full text-popover-foreground after:absolute after:-inset-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <motion.span
                  initial={reduced ? false : { rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <X className="size-4" aria-hidden />
                </motion.span>
              </DialogPrimitive.Close>

              <nav aria-label="Áreas do Oriens">
                <ul>
                  {areas.map((area, i) => {
                    const offset = bubbleOffset(i, areas.length);
                    const active = area.id === current;
                    return (
                      <motion.li key={area.id} {...motionFor(i)} style={centered(BUBBLE)} className="absolute">
                        <ButtonSurface
                          aria-current={active ? "true" : undefined}
                          onClick={() => onSelect(area.id, { x: ORIGIN.x + offset.x, y: ORIGIN.y + offset.y })}
                          className={cn(
                            // eslint-disable-next-line no-restricted-syntax -- shadcn-exception: foco sobre o véu preto nos dois temas
                            "relative flex size-full items-center justify-center rounded-full transition-transform active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black [&_svg]:size-5",
                            active ? "text-primary-foreground" : "text-popover-foreground ring-1 ring-inset ring-border",
                          )}
                        >
                          <area.icon className="size-5" aria-hidden />
                          <motion.span
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1, transition: { delay: reduced ? 0 : 0.14 + i * 0.028 } }}
                            exit={{ opacity: 0, transition: { duration: 0.08 } }}
                            className={cn(
                              // eslint-disable-next-line no-restricted-syntax -- shadcn-exception: rótulo sobre o véu preto nos dois temas
                              "absolute whitespace-nowrap text-xs font-medium leading-tight text-white",
                              offset.labelSide === "right" ? "left-full top-1/2 ml-2.5 -translate-y-1/2" : "left-1/2 top-full mt-1.5 -translate-x-1/2",
                            )}
                          >
                            {area.label}
                          </motion.span>
                        </ButtonSurface>
                      </motion.li>
                    );
                  })}
                </ul>
              </nav>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}

/** A bolha escolhida cresce até cobrir a tela e se desfaz sobre a nova área */
export function AreaTransition<T extends string>({
  transition,
  onCovered,
}: {
  transition: { area: AreaOption<T>; at: { x: number; y: number } } | null;
  onCovered: () => void;
}) {
  return (
    <AnimatePresence>
      {transition && (
        <motion.div
          key={transition.area.id}
          aria-hidden
          className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-card"
          initial={{ clipPath: `circle(${BUBBLE / 2}px at ${transition.at.x}px ${transition.at.y}px)` }}
          animate={{ clipPath: `circle(1100px at ${transition.at.x}px ${transition.at.y}px)` }}
          exit={{ opacity: 0, transition: { duration: 0.22 } }}
          transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
          onAnimationComplete={(definition) => {
            if (typeof definition === "object" && "clipPath" in definition) onCovered();
          }}
        >
          <motion.span
            className="flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ ...SPRING, delay: 0.1 }}
          >
            <transition.area.icon className="size-7" />
          </motion.span>
          <motion.span
            className="text-sm font-medium text-foreground"
            initial={{ y: 6, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.2, delay: 0.16 }}
          >
            {transition.area.label}
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
