import { bodyBack } from "../anatomy/bodyBack";
import { bodyFront } from "../anatomy/bodyFront";
import type { BodySlug } from "../anatomy/types";
import { cn } from "@/lib/utils";
import type { MuscleId } from "../data/healthFixtures";

export const SLUG_TO_MUSCLE: Partial<Record<BodySlug, MuscleId>> = {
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

export function MusclePair({ className, color }: {
  className: string;
  color: (id: MuscleId) => string | undefined;
}) {
  const renderMini = (side: "front" | "back") => {
    const parts = side === "front" ? bodyFront : bodyBack;
    const vb = side === "front" ? "40 70 644 1310" : "764 70 644 1310";
    return (
      <svg viewBox={vb} className={cn("overflow-visible", className)} aria-hidden="true">
        {parts.map((part, idx) => {
          const mid = part.slug ? SLUG_TO_MUSCLE[part.slug] : undefined;
          const fill = (mid && color(mid)) || "hsl(var(--muted-foreground) / 0.3)";
          const paths = [
            ...(part.path?.common ?? []),
            ...(part.path?.left ?? []),
            ...(part.path?.right ?? []),
          ];
          return (
            <g key={idx}>
              {paths.map((d, pi) => (
                <path key={pi} d={d} fill={fill} />
              ))}
            </g>
          );
        })}
      </svg>
    );
  };

  return <>{renderMini("front")}{renderMini("back")}</>;
}
