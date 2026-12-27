import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";
import { IconContext } from "@phosphor-icons/react/dist/lib/context";
import { BarbellIcon } from "@phosphor-icons/react/dist/csr/Barbell";
import { ChartDonutIcon } from "@phosphor-icons/react/dist/csr/ChartDonut";
import { PopcornIcon } from "@phosphor-icons/react/dist/csr/Popcorn";
import { ReadCvLogoIcon } from "@phosphor-icons/react/dist/csr/ReadCvLogo";
import { TipJarIcon } from "@phosphor-icons/react/dist/csr/TipJar";
import {
  Dumbbell,
  House,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Settings,
  TrendingUp,
  Utensils,
} from "lucide-react";
import { HeaderActionsProvider, HeaderActionsSlot } from "@/components/common/HeaderActions";
import { OriensLogo } from "@/components/common/OriensLogo";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { ButtonSurface } from "./ButtonSurface";
import { cn } from "@/lib/utils";
import { fmtClock, shortSessionName, type HealthRoute } from "../data/healthFixtures";
import { EmptyResult } from "./EmptyResult";
import { AreaTransition, GooeyAreaMenu, type AreaOption } from "./GooeyAreaMenu";

const MotionButton = motion.create(Button);

const RAIL_ICONS = { weight: "fill" } as const;

type AreaId = "work" | "financial" | "statistics" | "entertainment" | "health" | "settings";

const CONTEXTS: readonly AreaOption<AreaId>[] = [
  { id: "work", label: "Trabalho", icon: ReadCvLogoIcon },
  { id: "financial", label: "Finanças", icon: TipJarIcon },
  { id: "statistics", label: "Métricas", icon: ChartDonutIcon },
  { id: "entertainment", label: "Lazer", icon: PopcornIcon },
  { id: "health", label: "Saúde", icon: BarbellIcon },
];
const MOBILE_AREAS: readonly AreaOption<AreaId>[] = [...CONTEXTS, { id: "settings", label: "Ajustes", icon: Settings }];

const SIDEBAR_ITEMS: { key: HealthRoute; label: string; icon: typeof House }[] = [
  { key: "resumo", label: "Resumo", icon: House },
  { key: "treinos", label: "Treinos", icon: Dumbbell },
  { key: "dieta", label: "Dieta", icon: Utensils },
  { key: "evolucao", label: "Evolução", icon: TrendingUp },
];

const ROUTE_META: Record<HealthRoute, { label: string; icon: typeof House }> = {
  resumo: { label: "Resumo", icon: House },
  treinos: { label: "Treinos", icon: Dumbbell },
  live: { label: "Treino ao vivo", icon: Play },
  dieta: { label: "Dieta", icon: Utensils },
  evolucao: { label: "Evolução", icon: TrendingUp },
};

interface OriensShellProps {
  route: HealthRoute;
  onNavigate: (r: HealthRoute) => void;
  isMobile: boolean;
  mobileNavOpen: boolean;
  onMobileNavChange: (open: boolean) => void;
  /** Sessão em andamento; null oculta o banner "Treino ao vivo" */
  activeSession: string | null;
  liveElapsedSec: number;
  headerActions?: ReactNode;
  children: ReactNode;
}

function ContextRail({ area, onSelect }: { area: AreaId; onSelect: (id: AreaId) => void }) {
  return (
    <nav aria-label="Contextos" className="flex w-rail shrink-0 flex-col bg-background py-2">
      <IconContext.Provider value={RAIL_ICONS}>
        <ul className="flex min-h-0 flex-1 flex-col items-center gap-2">
          {CONTEXTS.map((ctx) => (
            <li key={ctx.id}>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onSelect(ctx.id)}
                aria-label={ctx.label}
                aria-current={ctx.id === area ? "page" : undefined}
                className="group/context h-auto w-14 flex-col gap-1 px-0 py-1 hover:no-underline [&_svg]:size-5"
              >
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-lg group-hover/context:bg-accent",
                    ctx.id === area ? "bg-accent text-foreground" : "text-muted-foreground",
                  )}
                >
                  <ctx.icon aria-hidden />
                </span>
                <span className="text-2xs">{ctx.label}</span>
              </Button>
            </li>
          ))}
          <li className="mt-auto">
            <Button
              type="button"
              variant="ghost"
              aria-label="Configurações"
              className="group/context h-auto w-14 flex-col gap-1 px-0 py-1 hover:no-underline [&_svg]:size-5"
            >
              <span className="flex size-8 items-center justify-center rounded-lg text-muted-foreground group-hover/context:bg-accent">
                <Settings className="size-4" aria-hidden />
              </span>
            </Button>
          </li>
        </ul>
      </IconContext.Provider>
    </nav>
  );
}

function HealthSidebar({
  route,
  onNavigate,
  activeSession,
  liveElapsedSec,
  onCollapse,
}: {
  route: HealthRoute;
  onNavigate: (r: HealthRoute) => void;
  activeSession: string | null;
  liveElapsedSec: number;
  onCollapse: () => void;
}) {
  return (
    <aside aria-label="Menu de Saúde" className="flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="flex h-app-header shrink-0 items-center justify-between gap-2 px-4">
        <span className="truncate text-base text-sidebar-foreground">Saúde</span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 shrink-0"
          aria-label="Esconder menu"
          aria-expanded
          onClick={onCollapse}
        >
          <PanelLeftClose aria-hidden />
        </Button>
      </div>
      <nav className="flex flex-col gap-0.5 p-2">
        {SIDEBAR_ITEMS.map((item) => {
          const active = route === item.key || (route === "live" && item.key === "treinos");
          const Icon = item.icon;
          return (
            <ButtonSurface
              key={item.key}
              onClick={() => onNavigate(item.key)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-8 items-center gap-2 rounded-lg pl-2 pr-3 text-sm transition-colors [&_svg]:size-4",
                active
                  ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                  : "text-sidebar-foreground hover:bg-sidebar-hover hover:text-sidebar-accent-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              <span>{item.label}</span>
            </ButtonSurface>
          );
        })}
      </nav>
      {activeSession && (
        <div className="mt-auto border-t border-sidebar-border p-3">
          <ButtonSurface
            onClick={() => onNavigate("live")}
            className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-sidebar-hover"
          >
            <span className="mx-1 size-2 shrink-0 rounded-full bg-current text-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-foreground">Treino ao vivo</div>
              <div className="truncate text-2xs tabular-nums text-muted-foreground">
                {shortSessionName(activeSession)} · {fmtClock(liveElapsedSec)}
              </div>
            </div>
          </ButtonSurface>
        </div>
      )}
    </aside>
  );
}

export function OriensShell({
  route,
  onNavigate,
  isMobile,
  mobileNavOpen,
  onMobileNavChange,
  activeSession,
  liveElapsedSec,
  headerActions,
  children,
}: OriensShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  /** Área aberta; fora de Saúde o protótipo mostra só um aviso */
  const [area, setArea] = useState<AreaId>("health");
  const [areaTransition, setAreaTransition] = useState<{ area: AreaOption<AreaId>; at: { x: number; y: number } } | null>(null);
  const reducedMotion = useReducedMotion();
  const outsideHealth = area !== "health";
  const areaLabel = MOBILE_AREAS.find((a) => a.id === area)?.label ?? "";

  const switchArea = (id: AreaId, at: { x: number; y: number }) => {
    onMobileNavChange(false);
    const next = MOBILE_AREAS.find((a) => a.id === id);
    if (id === area || !next) return;
    if (!isMobile || reducedMotion) setArea(id);
    else setAreaTransition({ area: next, at });
  };

  // Escolher outra tela na barra do protótipo traz de volta para Saúde
  useEffect(() => setArea("health"), [route]);

  const [navCompact, setNavCompact] = useState(false);
  const expandNavTimer = useRef<number | undefined>(undefined);
  const PageIcon = ROUTE_META[route].icon;

  useEffect(() => {
    setNavCompact(false);
    return () => window.clearTimeout(expandNavTimer.current);
  }, [route, isMobile, outsideHealth]);

  const handleContentScroll = () => {
    if (!isMobile || route === "live") return;
    setNavCompact(true);
    window.clearTimeout(expandNavTimer.current);
    expandNavTimer.current = window.setTimeout(() => setNavCompact(false), 180);
  };

  return (
    <div className={cn("relative flex h-full min-h-0 flex-col bg-background text-foreground", isMobile && "pt-[env(safe-area-inset-top)]")}>
      {/* AppTopBar exata (h-top-bar = 2.5rem). No treino ao vivo mobile ela sai: a tela é toda da sessão */}
      <header className={cn("flex h-top-bar shrink-0 items-center gap-2 px-3", isMobile && route === "live" && "hidden")}>
        {isMobile && (
          <IconContext.Provider value={RAIL_ICONS}>
            <GooeyAreaMenu
              open={mobileNavOpen}
              onOpenChange={onMobileNavChange}
              areas={MOBILE_AREAS}
              current={area}
              onSelect={switchArea}
            />
          </IconContext.Provider>
        )}
        <OriensLogo className="size-6" />
        <span className="text-sm font-semibold tracking-tight text-foreground">Oriens</span>
        {!isMobile && <span className="text-xs text-muted-foreground">· {areaLabel}</span>}
        <div className="ml-auto flex items-center gap-2">
          {headerActions}
          <span
            aria-label="Conta"
            className="flex size-7 items-center justify-center rounded-full border border-border bg-muted text-2xs font-semibold text-foreground"
          >
            LG
          </span>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {!isMobile && route !== "live" && (
          <ContextRail area={area} onSelect={(id) => {
            setArea(id);
            if (id === "health") onNavigate("resumo");
          }} />
        )}

        <div
          data-app-panel
          className={cn(
            "flex min-w-0 flex-1 overflow-hidden border-border",
            !isMobile && "mb-2 mr-2 rounded-lg border",
            isMobile && "border-t",
            "bg-card",
          )}
        >
          {!isMobile && route !== "live" && !outsideHealth && sidebarOpen && (
            <HealthSidebar
              route={route}
              onNavigate={onNavigate}
              activeSession={activeSession}
              liveElapsedSec={liveElapsedSec}
              onCollapse={() => setSidebarOpen(false)}
            />
          )}

          <main className="flex min-w-0 flex-1 flex-col overflow-x-clip">
            {outsideHealth ? (
              <div className="flex flex-1 items-center justify-center">
                <h1 className="sr-only">{areaLabel}</h1>
                <EmptyResult title={areaLabel} description="Esta área já existe no Oriens e fica fora deste protótipo.">
                  <Button
                    size="sm"
                    className="h-10 px-4"
                    onClick={() => switchArea("health", { x: 186, y: 440 })}
                  >
                    Voltar para Saúde
                  </Button>
                </EmptyResult>
              </div>
            ) : route === "live" ? (
              children
            ) : (
              <HeaderActionsProvider>
                <header
                  data-page-header
                  className={cn(
                    "relative z-30 flex h-app-header shrink-0 items-center gap-2 border-b border-sidebar-border bg-card",
                    isMobile ? "px-3" : "px-5",
                  )}
                >
                  {!isMobile && !sidebarOpen ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 shrink-0"
                      aria-label="Alternar menu de navegação"
                      aria-expanded={false}
                      onClick={() => setSidebarOpen(true)}
                    >
                      <PanelLeftOpen aria-hidden />
                    </Button>
                  ) : (
                    <PageIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  )}
                  <Breadcrumb aria-label="Breadcrumb" className="min-w-0 flex-1">
                    <BreadcrumbList className="flex-nowrap">
                      <BreadcrumbItem className="min-w-0">
                        <BreadcrumbPage className="truncate" title={ROUTE_META[route].label}>
                          {ROUTE_META[route].label}
                        </BreadcrumbPage>
                      </BreadcrumbItem>
                    </BreadcrumbList>
                  </Breadcrumb>
                  <HeaderActionsSlot />
                </header>
                <div
                  onScroll={handleContentScroll}
                  className={cn(
                    "min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain",
                    isMobile ? "px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4" : "px-12 pb-8 pt-6",
                  )}
                >
                  <div className="mx-auto flex max-w-6xl flex-col gap-5">{children}</div>
                </div>
              </HeaderActionsProvider>
            )}
          </main>
        </div>
      </div>

      {/* Navegação flutuante mobile em cápsula com chip expansível na aba ativa (compacta durante a rolagem) */}
      {isMobile && route !== "live" && !outsideHealth && (
        <MotionConfig reducedMotion="user">
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-card/95 via-card/60 to-transparent transition-all duration-300",
              navCompact ? "h-14 opacity-70" : "h-20 opacity-100",
            )}
          />
          <nav
            aria-label="Navegação de Saúde"
            onFocus={() => navCompact && setNavCompact(false)}
            className={cn(
              "pointer-events-none absolute inset-x-0 z-40 flex justify-center px-4 pb-[env(safe-area-inset-bottom)] transition-[bottom] duration-300",
              navCompact ? "bottom-2" : "bottom-3",
            )}
          >
            <motion.div
              layout
              transition={{ type: "spring", stiffness: 420, damping: 36, mass: 0.85 }}
              data-compact={navCompact || undefined}
              className={cn(
                "pointer-events-auto inline-flex items-center rounded-full border border-border/90 bg-popover/95 shadow-[0_10px_28px_-8px_hsl(0_0%_0%/0.22)] backdrop-blur-md transition-colors dark:border-border dark:bg-card/95 dark:shadow-[0_14px_34px_-8px_hsl(0_0%_0%/0.65)]",
                navCompact ? "gap-0 p-1" : "gap-1 p-1.5",
              )}
            >
              <AnimatePresence initial={false} mode="popLayout">
                {SIDEBAR_ITEMS.filter((item) => !navCompact || item.key === route).map((item) => {
                  const active = route === item.key;
                  const Icon = item.icon;
                  const showLiveDot = item.key === "treinos" && Boolean(activeSession) && !active;
                  return (
                    <MotionButton
                      variant="ghost"
                      key={item.key}
                      layout
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      transition={{ type: "spring", stiffness: 440, damping: 36, mass: 0.85 }}
                      type="button"
                      onClick={() => {
                        if (navCompact) {
                          setNavCompact(false);
                          return;
                        }
                        onNavigate(item.key);
                      }}
                      aria-label={
                        navCompact && active
                          ? `${item.label} — expandir barra de navegação`
                          : item.label
                      }
                      aria-current={active ? "page" : undefined}
                      aria-expanded={navCompact && active ? false : undefined}
                      title={navCompact && active ? "Expandir navegação" : item.label}
                      className={cn(
                        "relative rounded-full transition-[color,padding,height] duration-200 hover:no-underline max-md:min-h-0 focus-visible:ring-offset-1 focus-visible:ring-offset-popover",
                        active
                          ? navCompact
                            ? "h-8 px-3 text-foreground [&_svg]:size-4"
                            : "h-10 px-4 text-foreground [&_svg]:size-[18px]"
                          : "h-10 w-11 px-0 text-muted-foreground hover:bg-muted/70 [&_svg]:size-[18px]",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="oriens-mobile-nav-chip"
                          transition={{ type: "spring", stiffness: 440, damping: 36, mass: 0.85 }}
                          className="absolute inset-0 rounded-full bg-muted shadow-sm"
                          aria-hidden
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        <Icon
                          className={cn(
                            "shrink-0 transition-[width,height] duration-200",
                            navCompact && active ? "size-4" : "size-[18px]",
                          )}
                          aria-hidden
                        />
                        <AnimatePresence initial={false} mode="popLayout">
                          {active && (
                            <motion.span
                              key={item.key}
                              initial={{ opacity: 0, width: 0 }}
                              animate={{ opacity: 1, width: "auto" }}
                              exit={{ opacity: 0, width: 0 }}
                              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                              className={cn(
                                "overflow-hidden whitespace-nowrap font-semibold tracking-tight",
                                navCompact ? "text-[11px]" : "text-xs",
                              )}
                            >
                              {item.label}
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </span>
                      {showLiveDot && (
                        <span
                          aria-hidden
                          className="absolute right-2.5 top-2 z-10 size-1.5 rounded-full bg-primary"
                        />
                      )}
                    </MotionButton>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          </nav>
        </MotionConfig>
      )}

      {isMobile && (
        <IconContext.Provider value={RAIL_ICONS}>
          <AreaTransition
            transition={areaTransition}
            onCovered={() => {
              if (areaTransition) setArea(areaTransition.area.id);
              setAreaTransition(null);
            }}
          />
        </IconContext.Provider>
      )}
    </div>
  );
}
