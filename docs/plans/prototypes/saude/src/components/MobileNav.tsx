import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MotionButton = motion.create(Button);
const SPRING = { type: "spring", stiffness: 440, damping: 36, mass: 0.85 } as const;

interface NavItem<K extends string> {
  key: K;
  label: string;
  icon: LucideIcon;
}

export interface MobileNavHandle {
  /** Encolhe a barra enquanto a página rola */
  shrink: () => void;
}

interface MobileNavProps<K extends string> {
  items: NavItem<K>[];
  current: string;
  /** Item com um ponto: o treino em andamento */
  markedKey?: K;
  handleRef: Ref<MobileNavHandle>;
  onNavigate: (key: K) => void;
}

function NavButton<K extends string>({ item, active, compact, marked, onClick, ref }: { item: NavItem<K>; active: boolean; compact: boolean; marked: boolean; onClick: () => void; ref?: Ref<HTMLButtonElement> }) {
  const Icon = item.icon;
  const collapsed = compact && active;
  const size = !active ? "h-10 w-11 px-0 text-muted-foreground hover:bg-muted/70" : compact ? "h-8 px-3 text-foreground" : "h-10 px-4 text-foreground";
  return (
    <MotionButton
      ref={ref}
      variant="ghost"
      layout
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      transition={SPRING}
      type="button"
      onClick={onClick}
      aria-label={collapsed ? `${item.label}: expandir navegação` : item.label}
      aria-current={active ? "page" : undefined}
      aria-expanded={collapsed ? false : undefined}
      className={cn(
        "relative rounded-full transition-[color,padding,height] duration-200 hover:no-underline max-md:min-h-0 focus-visible:ring-offset-1 focus-visible:ring-offset-popover",
        collapsed ? "[&_svg]:size-4" : "[&_svg]:size-[18px]",
        size,
      )}
    >
      {active && <motion.span layoutId="oriens-mobile-nav-chip" transition={SPRING} className="absolute inset-0 rounded-full bg-muted" aria-hidden />}
      <span className="relative z-10 inline-flex items-center gap-1.5">
        <Icon className="shrink-0" aria-hidden />
        <AnimatePresence initial={false} mode="popLayout">
          {active && (
            <motion.span
              key={item.key}
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: "auto" }}
              exit={{ opacity: 0, width: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className={cn("overflow-hidden whitespace-nowrap font-semibold tracking-tight", compact ? "text-2xs" : "text-xs")}
            >
              {item.label}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      {marked && !active && <span aria-hidden className="absolute right-2.5 top-2 z-10 size-1.5 rounded-full bg-primary" />}
    </MotionButton>
  );
}

/** Navegação flutuante do celular; encolhe para a aba atual enquanto a página rola */
export function MobileNav<K extends string>({ items, current, markedKey, handleRef, onNavigate }: MobileNavProps<K>) {
  const [compact, setCompact] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useImperativeHandle(handleRef, () => ({
    shrink: () => {
      setCompact(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCompact(false), 180);
    },
  }));

  useEffect(() => {
    setCompact(false);
    return () => window.clearTimeout(timer.current);
  }, [current]);

  return (
    <MotionConfig reducedMotion="user">
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-card/95 via-card/60 to-transparent transition-all duration-300",
          compact ? "h-14 opacity-70" : "h-20 opacity-100",
        )}
      />
      <nav
        aria-label="Navegação de Saúde"
        onFocus={() => compact && setCompact(false)}
        className={cn(
          "pointer-events-none absolute inset-x-0 z-40 flex justify-center px-4 pb-[env(safe-area-inset-bottom)] transition-[bottom] duration-300",
          compact ? "bottom-2" : "bottom-3",
        )}
      >
        <motion.div
          layout
          transition={SPRING}
          data-compact={compact || undefined}
          className={cn("pointer-events-auto inline-flex items-center rounded-full border border-border bg-popover shadow-lg dark:bg-card", compact ? "gap-0 p-1" : "gap-1 p-1.5")}
        >
          <AnimatePresence initial={false}>
            {items
              .filter((item) => !compact || item.key === current)
              .map((item) => (
                <NavButton
                  key={item.key}
                  item={item}
                  active={current === item.key}
                  compact={compact}
                  marked={item.key === markedKey}
                  onClick={() => (compact ? setCompact(false) : onNavigate(item.key))}
                />
              ))}
          </AnimatePresence>
        </motion.div>
      </nav>
    </MotionConfig>
  );
}
