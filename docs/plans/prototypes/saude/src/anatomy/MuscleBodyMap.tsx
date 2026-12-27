import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { bodyFront } from "./bodyFront";
import { bodyBack } from "./bodyBack";
import type { BodyPart, BodySlug } from "./types";
import {
  bandLabel,
  bandOf,
  type MuscleId,
  type MuscleInfo,
} from "../data/healthFixtures";

/**
 * Mapeamento dos slugs anatômicos (react-native-body-highlighter, licença MIT — mesmo
 * vocabulário muscular esculpido de apps como openGym) para os 10 grupos canônicos do Oriens.
 */
const SLUG_TO_MUSCLE: Partial<Record<BodySlug, MuscleId>> = {
  chest: "CHEST",
  deltoids: "SHOULDERS",
  biceps: "BICEPS",
  triceps: "TRICEPS",
  abs: "CORE",
  obliques: "CORE",
  trapezius: "BACK",
  "upper-back": "BACK",
  "lower-back": "BACK",
  gluteal: "GLUTES",
  quadriceps: "QUADS",
  adductors: "QUADS",
  hamstring: "HAMSTRINGS",
  calves: "CALVES",
  tibialis: "CALVES",
};

interface MuscleBodyMapProps {
  muscles: Record<MuscleId, MuscleInfo>;
  selected: MuscleId;
  onSelect: (id: MuscleId) => void;
  isMobile: boolean;
  isDark: boolean;
  compact?: boolean;
}

function BodyFigure({
  side,
  parts,
  muscles,
  selected,
  hovered,
  onHover,
  onSelect,
  isDark,
}: {
  side: "front" | "back";
  parts: BodyPart[];
  muscles: Record<MuscleId, MuscleInfo>;
  selected: MuscleId;
  hovered: MuscleId | null;
  onHover: (id: MuscleId | null) => void;
  onSelect: (id: MuscleId) => void;
  isDark: boolean;
}) {
  const viewBox = side === "front" ? "40 70 644 1310" : "764 70 644 1310";
  const baseNeutral = isDark ? "hsl(240 3% 21%)" : "hsl(210 6% 80%)";
  const seamStroke = isDark ? "hsl(240 2% 9%)" : "hsl(0 0% 100%)";

  return (
    <figure className="flex flex-1 flex-col items-center gap-1.5">
      <svg
        viewBox={viewBox}
        className="h-auto max-h-[290px] w-full max-w-[164px] select-none overflow-visible"
        role="group"
        aria-label={side === "front" ? "Anatomia frontal" : "Anatomia posterior"}
      >
        {parts.map((part, idx) => {
          const slug = part.slug;
          const muscleId = slug ? SLUG_TO_MUSCLE[slug] : undefined;
          const allPaths = [
            ...(part.path?.common ?? []),
            ...(part.path?.left ?? []),
            ...(part.path?.right ?? []),
          ];
          if (!allPaths.length) return null;

          if (!muscleId) {
            return (
              <g key={`${slug ?? "part"}-${idx}`} pointerEvents="none">
                {allPaths.map((d, pi) => (
                  <path
                    key={pi}
                    d={d}
                    fill={baseNeutral}
                    stroke={seamStroke}
                    strokeWidth={3.5}
                    strokeLinejoin="round"
                  />
                ))}
              </g>
            );
          }

          const info = muscles[muscleId];
          const band = bandOf(info.rec);
          const isSel = selected === muscleId;
          const isHov = hovered === muscleId;
          const fill = `var(--muscle-${band})`;
          const stroke = isSel
            ? "hsl(var(--foreground))"
            : isHov
              ? "hsl(var(--primary))"
              : seamStroke;
          const strokeWidth = isSel ? 7 : isHov ? 5.5 : 3.5;

          return (
            <g
              key={`${slug}-${idx}`}
              role="button"
              tabIndex={0}
              aria-label={`${info.name}: ${info.rec}% recuperado (${bandLabel(band)})`}
              aria-pressed={isSel}
              onClick={() => onSelect(muscleId)}
              onMouseEnter={() => onHover(muscleId)}
              onMouseLeave={() => onHover(null)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(muscleId);
                }
              }}
              className="muscle-target cursor-pointer"
            >
              {allPaths.map((d, pi) => (
                <path
                  key={pi}
                  d={d}
                  data-interactive="true"
                  className="muscle-path"
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  strokeLinejoin="round"
                />
              ))}
            </g>
          );
        })}
      </svg>
      <figcaption className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">
        {side === "front" ? "Frente" : "Costas"}
      </figcaption>
    </figure>
  );
}

export function MuscleBodyMap({
  muscles,
  selected,
  onSelect,
  isMobile,
  isDark,
  compact = false,
}: MuscleBodyMapProps) {
  const [hovered, setHovered] = useState<MuscleId | null>(null);

  const activeId = hovered ?? selected;
  const info = muscles[activeId];
  const band = bandOf(info.rec);
  const remH = Math.max(0, info.windowH - info.elapsedH);
  const monoCls = "tabular-nums";

  return (
    <div className="flex flex-col gap-3">
      <div className={cn("grid gap-3", compact || isMobile ? "grid-cols-1" : "grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] items-start")}>
        {/* Palco anatômico estilo OpenGym (plano sobre o card, sem superfície própria) */}
        <div className="flex flex-col items-center gap-3 py-1">
          <div className="flex w-full items-start justify-center gap-3">
            {(["front", "back"] as const).map((side) => (
              <BodyFigure
                key={side}
                side={side}
                parts={side === "front" ? bodyFront : bodyBack}
                muscles={muscles}
                selected={selected}
                hovered={hovered}
                onHover={setHovered}
                onSelect={onSelect}
                isDark={isDark}
              />
            ))}
          </div>

          <div className={cn(
            "text-xs text-muted-foreground",
            isMobile ? "grid w-full grid-cols-3" : "flex flex-wrap justify-center gap-x-4 gap-y-1",
          )}>
            {[
              { label: "Fatigado", range: "0–35%", state: "fatigued" },
              { label: isMobile ? "Recuperando" : "Em recuperação", range: "36–79%", state: "recovering" },
              { label: "Pronto", range: "80–100%", state: "ready" },
            ].map(({ label, range, state }) => (
              <span key={range} className={cn("flex items-center gap-1", isMobile && "flex-col")}>
                <span className="inline-flex items-center gap-1.5">
                  <span data-fatigue={state} className="size-2.5 rounded-[3px] bg-primary" />
                  {label}
                </span>
                <span>{isMobile ? range : `(${range})`}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Painel inspetor do músculo (plano, separado por hairline sem card aninhado) */}
        <div className="flex flex-col gap-3 border-t border-border pt-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-foreground">{info.name}</div>
              <div className="text-xs text-muted-foreground">{info.last}</div>
            </div>
            <Badge data-fatigue={band} className="tabular-nums hover:bg-primary">
              {bandLabel(band)} · {info.rec}%
            </Badge>
          </div>

          <Progress
            value={info.rec}
            data-fatigue={band}
            className="h-2 bg-muted"
            aria-label={`Recuperação de ${info.name}: ${info.rec}%`}
          />

          <div className="grid grid-cols-3 divide-x divide-border text-xs">
            <div className="pr-2">
              <span className="text-muted-foreground">Séries eq.</span>
              <div className={cn("mt-0.5 font-semibold text-foreground", monoCls)}>{info.sets} séries</div>
            </div>
            <div className="px-2">
              <span className="text-muted-foreground">Janela</span>
              <div className={cn("mt-0.5 font-semibold text-foreground", monoCls)}>{info.windowH}h</div>
            </div>
            <div className="pl-2">
              <span className="text-muted-foreground">Pronto em</span>
              <div className={cn("mt-0.5 font-semibold text-foreground", monoCls)}>
                {remH === 0 ? "Agora" : `~${remH}h`}
              </div>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">Última carga: </span>
            {info.exercises.join(" · ")}
          </p>
        </div>
      </div>

      {/* Faixa tátil dos 10 grupos musculares (carrossel 1-linha no mobile; wrap limpo no desktop) */}
      <div
        className={cn(
          "flex gap-1.5",
          isMobile ? "flex-nowrap overflow-x-auto pb-1" : "flex-wrap",
        )}
        role="group"
        aria-label="Selecionar grupo muscular"
      >
        {Object.values(muscles).map((mu) => {
          const mb = bandOf(mu.rec);
          const isSel = selected === mu.id;
          return (
            <Button
              key={mu.id}
              type="button"
              onClick={() => onSelect(mu.id)}
              aria-pressed={isSel}
              variant={isSel ? "secondary" : "ghost"} size="sm" className={cn("shrink-0 gap-1.5", isMobile ? "h-9" : "h-8", !isSel && "font-normal")}
            >
              <span data-fatigue={mb} className="size-2 rounded-full bg-primary" />
              <span>{mu.name}</span>
              <span className={cn("text-muted-foreground", monoCls)}>{mu.rec}%</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
