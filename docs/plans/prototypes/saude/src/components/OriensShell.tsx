import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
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
import { MobileNav, type MobileNavHandle } from "./MobileNav";
import { EmptyResult } from "./EmptyResult";
import { AreaTransition, GooeyAreaMenu, type AreaOption } from "./GooeyAreaMenu";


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

const WIDE = "(min-width: 1100px)";

/** Em janela estreita o menu começa recolhido, para o conteúdo não ficar espremido */
function useSidebarOpen() {
  const [open, setOpen] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => {
    const query = window.matchMedia(WIDE);
    const sync = () => setOpen(query.matches);
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return [open, setOpen] as const;
}

/** Cabeçalho da página: nome da tela e as ações que cada uma publica */
function PageHeader({ route, onOpenMenu }: { route: HealthRoute; onOpenMenu?: () => void }) {
  const { label, icon: PageIcon } = ROUTE_META[route];
  return (
    <header data-page-header className="relative z-30 flex h-app-header shrink-0 items-center gap-2 border-b border-sidebar-border bg-card px-3 md:px-5">
      {onOpenMenu ? (
        <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0" aria-label="Mostrar menu" aria-expanded={false} onClick={onOpenMenu}>
          <PanelLeftOpen aria-hidden />
        </Button>
      ) : (
        <PageIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      )}
      <Breadcrumb aria-label="Breadcrumb" className="min-w-0 flex-1">
        <BreadcrumbList className="flex-nowrap">
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="truncate" title={label}>
              {label}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <HeaderActionsSlot />
    </header>
  );
}

function PageBody({ route, isMobile, onOpenMenu, onScroll, children }: { route: HealthRoute; isMobile: boolean; onOpenMenu?: () => void; onScroll: () => void; children: ReactNode }) {
  return (
    <HeaderActionsProvider>
      <PageHeader route={route} onOpenMenu={onOpenMenu} />
      <div
        onScroll={onScroll}
        className={cn(
          "min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain",
          isMobile ? "px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4" : "px-6 pb-8 pt-6 desktop:px-12",
        )}
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-5">{children}</div>
      </div>
    </HeaderActionsProvider>
  );
}

/** Área do Oriens aberta; fora de Saúde o protótipo mostra só um aviso */
function useArea(route: HealthRoute, isMobile: boolean, onSwitch: () => void) {
  const [area, setArea] = useState<AreaId>("health");
  const [areaTransition, setAreaTransition] = useState<{ area: AreaOption<AreaId>; at: { x: number; y: number } } | null>(null);
  const reducedMotion = useReducedMotion();

  // Escolher outra tela na barra do protótipo traz de volta para Saúde
  useEffect(() => setArea("health"), [route]);

  return {
    area,
    setArea,
    areaLabel: MOBILE_AREAS.find((a) => a.id === area)?.label ?? "",
    areaTransition,
    switchArea: (id: AreaId, at: { x: number; y: number }) => {
      onSwitch();
      const next = MOBILE_AREAS.find((a) => a.id === id);
      if (id === area || !next) return;
      if (!isMobile || reducedMotion) setArea(id);
      else setAreaTransition({ area: next, at });
    },
    finishTransition: () => {
      if (areaTransition) setArea(areaTransition.area.id);
      setAreaTransition(null);
    },
  };
}

function TopBar({ areaLabel, actions, children }: { areaLabel?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <header className="flex h-top-bar shrink-0 items-center gap-2 px-3">
      {children}
      <OriensLogo className="size-6" />
      <span className="text-sm font-semibold tracking-tight text-foreground">Oriens</span>
      {areaLabel && <span className="text-xs text-muted-foreground">· {areaLabel}</span>}
      <div className="ml-auto flex items-center gap-2">
        {actions}
        <span aria-label="Conta" className="flex size-7 items-center justify-center rounded-full border border-border bg-muted text-2xs font-semibold text-foreground">
          LG
        </span>
      </div>
    </header>
  );
}

function OutsideHealth({ label, onBack }: { label: string; onBack: () => void }) {
  return (
    <div className="flex flex-1 items-center justify-center">
      <h1 className="sr-only">{label}</h1>
      <EmptyResult title={label} description="Esta área já existe no Oriens e fica fora deste protótipo.">
        <Button size="sm" className="h-10 px-4" onClick={onBack}>
          Voltar para Saúde
        </Button>
      </EmptyResult>
    </div>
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
  const [sidebarOpen, setSidebarOpen] = useSidebarOpen();
  const { area, setArea, areaLabel, switchArea, areaTransition, finishTransition } = useArea(route, isMobile, () => onMobileNavChange(false));
  const outsideHealth = area !== "health";
  const isLive = route === "live";
  /** O treino ao vivo no computador esconde trilho e menu */
  const desktopNav = !isMobile && !isLive;
  const navRef = useRef<MobileNavHandle>(null);

  return (
    <div className={cn("relative flex h-full min-h-0 flex-col bg-background text-foreground", isMobile && "pt-[env(safe-area-inset-top)]")}>
      {/* No treino ao vivo do celular a barra sai: a tela é toda da sessão */}
      {!(isMobile && isLive) && (
        <TopBar areaLabel={isMobile ? undefined : areaLabel} actions={headerActions}>
          {isMobile && (
            <IconContext.Provider value={RAIL_ICONS}>
              <GooeyAreaMenu open={mobileNavOpen} onOpenChange={onMobileNavChange} areas={MOBILE_AREAS} current={area} onSelect={switchArea} />
            </IconContext.Provider>
          )}
        </TopBar>
      )}

      <div className="flex min-h-0 flex-1">
        {desktopNav && (
          <ContextRail area={area} onSelect={(id) => {
            setArea(id);
            if (id === "health") onNavigate("resumo");
          }} />
        )}

        <div
          data-app-panel
          className={cn("flex min-w-0 flex-1 overflow-hidden border-border bg-card", isMobile ? "border-t" : "mb-2 mr-2 rounded-lg border")}
        >
          {desktopNav && !outsideHealth && sidebarOpen && (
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
              <OutsideHealth label={areaLabel} onBack={() => switchArea("health", { x: 186, y: 440 })} />
            ) : isLive ? (
              children
            ) : (
              <PageBody
                route={route}
                isMobile={isMobile}
                onOpenMenu={isMobile || sidebarOpen ? undefined : () => setSidebarOpen(true)}
                onScroll={() => navRef.current?.shrink()}
              >
                {children}
              </PageBody>
            )}
          </main>
        </div>
      </div>

      {isMobile && !isLive && !outsideHealth && (
        <MobileNav items={SIDEBAR_ITEMS} current={route} markedKey={activeSession ? "treinos" : undefined} handleRef={navRef} onNavigate={onNavigate} />
      )}

      <IconContext.Provider value={RAIL_ICONS}>
        <AreaTransition
          transition={areaTransition}
          onCovered={finishTransition}
        />
      </IconContext.Provider>
    </div>
  );
}
