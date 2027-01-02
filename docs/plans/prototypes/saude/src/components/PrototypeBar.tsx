/* eslint-disable no-restricted-syntax -- shadcn-exception: barra de revisão do protótipo, fora do produto */
import { Eye, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { HealthRoute } from "../data/healthFixtures";

/** Estado dos dados de cardio e medidas */
export type DataState = "ready" | "empty" | "loading" | "error";

interface PrototypeBarProps {
  dataState: DataState;
  onDataState: (state: DataState) => void;
  route: HealthRoute;
  device: "desktop" | "mobile";
  theme: "light" | "dark";
  showSlices: boolean;
  onRoute: (route: HealthRoute) => void;
  onDevice: (device: "desktop" | "mobile") => void;
  onTheme: (theme: "light" | "dark") => void;
  onToggleSlices: () => void;
  onFirstAccess: () => void;
  onReview: () => void;
}

/** Controles de revisão, fora do app; em um celular real a barra some */
export function PrototypeBar({ route, device, theme, showSlices, dataState, onDataState, onRoute, onDevice, onTheme, onToggleSlices, onFirstAccess, onReview }: PrototypeBarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Controles do protótipo Oriens Saúde"
      className="sticky top-0 z-50 flex flex-wrap max-[480px]:hidden items-center gap-x-4 gap-y-2 border-b border-white/10 bg-[hsl(240_3%_10%)] px-3.5 py-2 text-xs text-[hsl(200_6%_90%)]"
    >
      <span className="inline-flex items-center gap-2 font-semibold">
        <span className="size-2 rounded-full bg-[hsl(24_100%_55%)]" />
        Oriens Saúde · #321 (Protótipo React)
      </span>

      <div className="flex items-center gap-1.5">
        <span className="text-white/60">Tela</span>
        <div className="inline-flex rounded-md bg-white/10 p-0.5">
          {(
            [
              ["resumo", "Resumo"],
              ["treinos", "Treinos"],
              ["live", "Ao Vivo"],
              ["dieta", "Dieta"],
              ["evolucao", "Evolução"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              data-proto="route"
              data-val={k}
              aria-pressed={route === k}
              onClick={() => onRoute(k)}
              className={cn(
                "rounded px-2 py-1 text-xs font-medium transition-colors",
                route === k ? "bg-[hsl(24_100%_55%)] font-semibold text-[hsl(240_3%_6%)]" : "text-white/80 hover:text-white",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <div className="inline-flex rounded-md bg-white/10 p-0.5">
          <button
            type="button"
            data-proto="device"
            data-val="desktop"
            aria-pressed={device === "desktop"}
            onClick={() => onDevice("desktop")}
            className={cn(
              "rounded px-2 py-1 text-xs font-medium",
              device === "desktop" ? "bg-[hsl(24_100%_55%)] font-semibold text-[hsl(240_3%_6%)]" : "text-white/80",
            )}
          >
            Desktop 1440
          </button>
          <button
            type="button"
            data-proto="device"
            data-val="mobile"
            aria-pressed={device === "mobile"}
            onClick={() => onDevice("mobile")}
            className={cn(
              "rounded px-2 py-1 text-xs font-medium",
              device === "mobile" ? "bg-[hsl(24_100%_55%)] font-semibold text-[hsl(240_3%_6%)]" : "text-white/80",
            )}
          >
            Celular 390
          </button>
        </div>
        <div className="inline-flex rounded-md bg-white/10 p-0.5">
          <button
            type="button"
            data-proto="theme"
            data-val="light"
            aria-pressed={theme === "light"}
            onClick={() => onTheme("light")}
            className={cn(
              "rounded px-2 py-1 text-xs font-medium",
              theme === "light" ? "bg-[hsl(24_100%_55%)] font-semibold text-[hsl(240_3%_6%)]" : "text-white/80",
            )}
          >
            Claro
          </button>
          <button
            type="button"
            data-proto="theme"
            data-val="dark"
            aria-pressed={theme === "dark"}
            onClick={() => onTheme("dark")}
            className={cn(
              "rounded px-2 py-1 text-xs font-medium",
              theme === "dark" ? "bg-[hsl(24_100%_55%)] font-semibold text-[hsl(240_3%_6%)]" : "text-white/80",
            )}
          >
            Escuro
          </button>
        </div>
      </div>

      {showSlices && (
        <div className="flex items-center gap-1.5">
          <span className="text-white/60">Cardio e medidas</span>
          <div className="inline-flex rounded-md bg-white/10 p-0.5">
            {(
              [
                ["ready", "Com dados"],
                ["empty", "Vazio"],
                ["loading", "Carregando"],
                ["error", "Erro"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                data-proto="data"
                data-val={k}
                aria-pressed={dataState === k}
                onClick={() => onDataState(k)}
                className={cn("rounded px-2 py-1 text-xs font-medium", dataState === k ? "bg-[hsl(24_100%_55%)] font-semibold text-[hsl(240_3%_6%)]" : "text-white/80")}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          data-proto="slices"
          aria-pressed={showSlices}
          onClick={onToggleSlices}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
            showSlices
              ? "border-[hsl(24_100%_55%)] bg-[hsl(24_100%_55%/0.18)] text-[hsl(24_100%_68%)]"
              : "border-white/20 bg-white/5 text-white/85 hover:bg-white/10",
          )}
        >
          <Sparkles className="size-3.5" />
          {showSlices ? "Fatias 2–3: Ligado" : "+ Preview Fatias 2–3"}
        </button>
        <button
          type="button"
          data-proto="onboarding"
          onClick={onFirstAccess}
          className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-white/5 px-2.5 py-1 text-xs font-medium text-white/90 hover:bg-white/10"
        >
          Primeiro acesso
        </button>
        <button
          type="button"
          data-proto="review"
          onClick={onReview}
          className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-white/5 px-2.5 py-1 text-xs font-medium text-white/90 hover:bg-white/10"
        >
          <Eye className="size-3.5" />
          Crítica Unslop
        </button>
      </div>
    </div>
  );
}
