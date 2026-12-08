import { forwardRef, useEffect, useMemo, useState, type CSSProperties, type HTMLAttributes } from "react";
import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

/**
 * Ambient light rays shining down from the top of a container.
 * Adapted from Magic UI (`https://magicui.design/docs/components/light-rays`, MIT License)
 * to Oriens tokens, Tailwind v3, deterministic ray generation, and `prefers-reduced-motion`.
 */
export interface LightRaysProps extends HTMLAttributes<HTMLDivElement> {
  count?: number;
  color?: string;
  blur?: number;
  speed?: number;
  length?: string;
}

type LightRay = {
  id: string;
  left: number;
  rotate: number;
  width: number;
  swing: number;
  delay: number;
  duration: number;
  intensity: number;
};

const RAY_SEED = 0x4f524945;
const RAY_GRADIENT =
  "linear-gradient(to bottom, color-mix(in srgb, var(--light-rays-tint) 70%, transparent), transparent)";
const PRIMARY_GLOW_GRADIENT =
  "radial-gradient(circle at 20% 15%, color-mix(in srgb, var(--light-rays-tint) 45%, transparent), transparent 70%)";
const SECONDARY_GLOW_GRADIENT =
  "radial-gradient(circle at 80% 10%, color-mix(in srgb, var(--light-rays-tint) 35%, transparent), transparent 75%)";

function createSeededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createRays(count: number, cycle: number): LightRay[] {
  if (count <= 0) return [];
  const nextRandom = createSeededRandom(RAY_SEED);
  const step = 84 / Math.max(count, 1);

  return Array.from({ length: count }, (_, index) => {
    const jitter = (nextRandom() - 0.5) * step * 0.65;
    const left = Number(Math.min(92, Math.max(8, 8 + step * (index + 0.5) + jitter)).toFixed(2));
    const rotate = Number((-28 + nextRandom() * 56).toFixed(2));
    const width = Math.round(160 + nextRandom() * 160);
    const swing = Number((0.8 + nextRandom() * 1.8).toFixed(2));
    const delay = Number((nextRandom() * cycle).toFixed(2));
    const duration = Number((cycle * (0.75 + nextRandom() * 0.5)).toFixed(2));
    const intensity = Number((0.6 + nextRandom() * 0.5).toFixed(2));

    return {
      id: `${index}-${Math.round(left * 10)}`,
      left,
      rotate,
      width,
      swing,
      delay,
      duration,
      intensity,
    };
  });
}

function Ray({
  left,
  rotate,
  width,
  swing,
  delay,
  duration,
  intensity,
  reducedMotion,
}: LightRay & { reducedMotion: boolean }) {
  const peakOpacity = Math.min(1, intensity);
  const baseStyle: CSSProperties = {
    left: `calc(${left}% - ${width / 2}px)`,
    width: `${width}px`,
    height: "var(--light-rays-length)",
    background: RAY_GRADIENT,
    filter: "blur(var(--light-rays-blur))",
  };

  if (reducedMotion) {
    return (
      <div
        data-light-ray="static"
        className="pointer-events-none absolute -top-[12%] origin-top rounded-full mix-blend-screen"
        style={{
          ...baseStyle,
          opacity: Number((peakOpacity * 0.65).toFixed(3)),
          transform: `rotate(${rotate}deg)`,
        }}
      />
    );
  }

  return (
    <motion.div
      data-light-ray="animated"
      className="pointer-events-none absolute -top-[12%] origin-top rounded-full opacity-0 mix-blend-screen"
      style={baseStyle}
      initial={{ opacity: 0, transform: `rotate(${rotate}deg)` }}
      animate={{
        opacity: [0, peakOpacity, 0],
        transform: [
          `rotate(${rotate - swing}deg)`,
          `rotate(${rotate + swing}deg)`,
          `rotate(${rotate - swing}deg)`,
        ],
      }}
      transition={{
        duration,
        repeat: Infinity,
        ease: "easeInOut",
        delay,
        repeatDelay: duration * 0.1,
      }}
    />
  );
}

function usePrefersReducedMotion(): boolean {
  const motionReduced = useReducedMotion();
  const [mediaReduced, setMediaReduced] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setMediaReduced(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);

  return Boolean(motionReduced || mediaReduced);
}

export const LightRays = forwardRef<HTMLDivElement, LightRaysProps>(function LightRays(
  {
    className,
    style,
    count = 7,
    color = "var(--light-rays-color)",
    blur = 36,
    speed = 14,
    length = "70vh",
    ...props
  },
  ref,
) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const cycleDuration = Math.max(speed, 0.1);
  const rays = useMemo(() => createRays(count, cycleDuration), [count, cycleDuration]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-light-rays=""
      className={cn(
        "pointer-events-none absolute inset-0 isolate select-none overflow-hidden rounded-[inherit]",
        className,
      )}
      style={
        {
          contain: "strict",
          "--light-rays-tint": color,
          "--light-rays-blur": `${blur}px`,
          "--light-rays-length": length,
          ...style,
        } as CSSProperties
      }
      {...props}
    >
      <div className="absolute inset-0 overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-60"
          style={{ background: PRIMARY_GLOW_GRADIENT }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-60"
          style={{ background: SECONDARY_GLOW_GRADIENT }}
        />
        {rays.map((ray) => (
          <Ray key={ray.id} {...ray} reducedMotion={prefersReducedMotion} />
        ))}
      </div>
    </div>
  );
});
