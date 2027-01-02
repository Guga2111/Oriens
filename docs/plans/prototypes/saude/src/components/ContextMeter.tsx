import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Droplet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useViewportModal } from "./ResponsiveModal";
import { Button } from "@/components/ui/button";

/* ══ Context meter (Bencho — MIT bencho.dev/licence) ══════
   Adaptado para o resumo de calorias e distribuição de macros
   do Oriens Saúde, preservando integralmente a mecânica original:
   - Um campo de 200 pontos (20×10, cada quadrado exato de 11×11
     com gap de 3px) OU barra empilhada com squeeze flex-grow.
   - Cada macro preenche sua faixa coluna por coluna; o espaço
     restante da meta aparece como a grade sutil vazia.
   - Passar o ponteiro ou focar qualquer chip ou ponto ilumina
     aquele macro, recolhe os demais (opacity 0.22) e rola o
     número grande com o odômetro blur-pop.

   ── EVERY DOT IS AN INDEX ───────────────────────────────
   Dot i belongs to whichever kind's running total it falls inside,
   so a dot never moves: updating the day's intake changes which
   kind each index belongs to, and the colour change is the animation.
   A delay that grows along the indices that changed makes it a ripple
   rather than a cut.

   ── THE FIGURE POPS IN ──────────────────────────────────
   The Price flow block's number pop-in, recycled: a digit that
   changes rises a hair out of a 2px blur and lands a touch past
   its mark, left to right 70ms apart — from below when the figure
   grows, from above when it shrinks. Every digit is keyed by its
   place and its value, so one that did not change never moves. */

export type MeterStyle = "Field" | "Bar";

type MacroKindId = "carb" | "prot" | "fat" | "fib";
type MacroKind = { id: MacroKindId; name: string; kcal: number; grams: number; goalGrams: number };

/* 200 dots across the daily calorie budget: 20 across, 10 down, each
   an exact 11 by 11 on a 3px gap, so every one is the same true square */
const COLS = 20;
const ROWS = 10;
const WINDOW_DOTS = COLS * ROWS;
const DOT_W = 11;
const DOT_H = 11;
const GAP = 3;

/* the whole ripple fits inside the squeeze: every dot that changes
   has started by RIPPLE ms, so the swap lands cleanly rather than
   trailing on. 1 rather than 0 for the first, since 0 reads as "unchanged" */
const RIPPLE = 220;

/* the bar's corners: OUTER at its two ends, INNER where pieces meet */
const OUTER = 6;
const INNER = 2;
const corners = (first: boolean, last: boolean) => ({
  borderTopLeftRadius: first ? OUTER : INNER,
  borderBottomLeftRadius: first ? OUTER : INNER,
  borderTopRightRadius: last ? OUTER : INNER,
  borderBottomRightRadius: last ? OUTER : INNER,
});

function Roll({ text, up }: { text: string; up: boolean }) {
  const chars = text.split("");
  /* places counted from the right, so a new leading digit does not
     shift the keys of the ones already there */
  return (
    <span className="ctx-roll" aria-hidden="true">
      {chars.map((c, i) => {
        const place = chars.length - 1 - i;
        if (!/[0-9]/.test(c)) {
          return (
            <span key={`s${place}`} className="ctx-sym">
              {c}
            </span>
          );
        }
        return (
          <span key={`p${place}`} className="ctx-wheel">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={c}
                className="ctx-digit"
                initial={{ y: up ? "0.18em" : "-0.18em", opacity: 0, filter: "blur(2px)" }}
                animate={{ y: "0em", opacity: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, filter: "blur(2px)", transition: { duration: 0.16 } }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: i * 0.055 }}
              >
                {c}
              </motion.span>
            </AnimatePresence>
          </span>
        );
      })}
    </span>
  );
}

function buildOwners(kinds: MacroKind[], goalKcal: number): (MacroKindId | null)[] {
  const denom = Math.max(goalKcal, kinds.reduce((a, k) => a + k.kcal, 0), 1);
  const out: (MacroKindId | null)[] = [];
  kinds.forEach((k) => {
    const count = Math.round((k.kcal / denom) * WINDOW_DOTS);
    for (let j = 0; j < count && out.length < WINDOW_DOTS; j++) {
      out.push(k.id);
    }
  });
  while (out.length < WINDOW_DOTS) out.push(null);
  return out;
}

export interface ContextMeterProps {
  title?: string;
  kcal: number;
  goalKcal: number;
  protein: number;
  goalProtein: number;
  carbs: number;
  goalCarbs: number;
  fat: number;
  goalFat: number;
  fiber?: number;
  waterMl?: number;
  onAddWater?: (ml: number) => void;
  onAddMeal?: () => void;
  onOpenDiary?: () => void;
  /** a field of dots, or one stacked bar */
  defaultStyle?: MeterStyle;
  /** semantic Oriens hues, or monochrome strengths of ink */
  colour?: "Colour" | "Mono";
}

export function ContextMeter({
  title = "Ingestão hoje",
  kcal,
  goalKcal,
  protein,
  goalProtein,
  carbs,
  goalCarbs,
  fat,
  goalFat,
  fiber = 17,
  waterMl,
  onAddWater,
  onAddMeal,
  onOpenDiary,
  defaultStyle = "Field",
  colour = "Colour",
}: ContextMeterProps) {
  const [meterStyle, setMeterStyle] = useState<MeterStyle>(defaultStyle);
  const [hot, setHot] = useState<MacroKindId | null>(null);
  const [waveTick, setWaveTick] = useState(0);

  const effP = Math.round(protein);
  const effC = Math.round(carbs);
  const effG = Math.round(fat);
  const effFib = Math.round(fiber);
  const effKcal = Math.round(kcal);

  /* biggest first, fixed order across Field, Bar and Chips so updates
     shrink/grow bands in place rather than reshuffling them */
  const kinds: MacroKind[] = [
    { id: "carb", name: "Carboidrato", kcal: effC * 4, grams: effC, goalGrams: goalCarbs },
    { id: "prot", name: "Proteína", kcal: effP * 4, grams: effP, goalGrams: goalProtein },
    { id: "fat", name: "Gordura", kcal: effG * 9, grams: effG, goalGrams: goalFat },
    { id: "fib", name: "Fibras", kcal: effFib * 2, grams: effFib, goalGrams: 30 },
  ];

  const prevOwnersRef = useRef<(MacroKindId | null)[] | null>(null);
  const owners = buildOwners(kinds, goalKcal);
  const prevOwners = prevOwnersRef.current ?? owners;

  // Calcula delays em cascata para os pontos que mudaram desde o último estado
  const changedIndices: number[] = [];
  owners.forEach((o, i) => {
    if (o !== prevOwners[i]) changedIndices.push(i);
  });
  const firstIdx = changedIndices[0] ?? 0;
  const lastIdx = changedIndices[changedIndices.length - 1] ?? firstIdx;
  const delays = owners.map((o, i) =>
    o !== prevOwners[i]
      ? 1 + Math.round(((i - firstIdx) / (lastIdx - firstIdx || 1)) * RIPPLE)
      : 0,
  );
  prevOwnersRef.current = owners;

  const hotKind = hot ? kinds.find((k) => k.id === hot) ?? null : null;
  const targetValue = hotKind ? hotKind.grams : effKcal;
  const displayText = hotKind
    ? `${hotKind.grams}g`
    : `${effKcal.toLocaleString("pt-BR")}`;

  /* which way the wheels turn: up for more, down for less */
  const lastRef = useRef(targetValue);
  const upRef = useRef(true);
  if (targetValue !== lastRef.current) {
    upRef.current = targetValue > lastRef.current;
    lastRef.current = targetValue;
  }

  const deltaKcal = effKcal - goalKcal;
  const over = deltaKcal > 0;
  const pct = Math.round((effKcal / Math.max(1, goalKcal)) * 100);
  const totalMacroKcal = kinds.reduce((a, k) => a + k.kcal, 0);
  const roomKcal = Math.max(0, goalKcal - totalMacroKcal);
  const waterBtnCls = useViewportModal().isMobile ? "h-10" : undefined;
  const waveAttr = waveTick === 0 ? undefined : waveTick % 2 === 1 ? "a" : "b";

  return (
    <div
      className="ctx"
      data-hot={hot || undefined}
      data-mono={colour === "Mono" || undefined}
      onPointerLeave={() => setHot(null)}
    >
      <div className="ctx-head">
        <div className="flex items-center gap-2">
          <span className="ctx-title">{title}</span>
          {over ? (
            <Badge variant="warning" className="h-5 px-1.5 text-2xs">
              +{deltaKcal.toLocaleString("pt-BR")} kcal
            </Badge>
          ) : (
            <span className="text-xs tabular-nums text-muted-foreground">{pct}%</span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {onAddMeal && (
            <button type="button" className="ctx-act" onClick={onAddMeal}>
              + Refeição
            </button>
          )}
          <button
            type="button"
            className="ctx-act"
            data-quiet
            onClick={() => {
              setMeterStyle((s) => (s === "Field" ? "Bar" : "Field"));
              setWaveTick((t) => t + 1);
            }}
            aria-label="Alternar visualização entre pontos e barra"
          >
            {meterStyle === "Field" ? "Barra" : "Pontos"}
          </button>
        </div>
      </div>

      <div className="ctx-figure" aria-live="polite">
        <span className="ctx-num">
          <span className="ctx-sr">{displayText}</span>
          <Roll text={displayText} up={upRef.current} />
        </span>
        <span className="ctx-of">
          {hotKind
            ? `${hotKind.name} · meta ${hotKind.goalGrams}g (${hotKind.kcal} kcal)`
            : `de ${goalKcal.toLocaleString("pt-BR")} kcal`}
        </span>
      </div>

      {meterStyle === "Bar" ? (
        /* ── COMPACT SQUEEZES, IT DOES NOT RESHUFFLE ──────────
           The widths are real flex-grow transitions rather than a
           layout scale, so the corners stay true every frame. */
        <div
          className="ctx-bar"
          aria-hidden="true"
          data-wave={waveAttr}
          onPointerLeave={() => setHot(null)}
        >
          {kinds.map((c, n) => (
            <i
              key={c.id}
              className="ctx-seg"
              data-kind={c.id}
              data-dim={(hot !== null && c.id !== hot) || undefined}
              style={
                {
                  flexGrow: Math.max(c.kcal, 12),
                  ...corners(n === 0, roomKcal === 0 && n === kinds.length - 1),
                  "--ctx-wave": `${n * 55}ms`,
                  "--ctx-give": c.id === "carb" ? 0.82 : 0.93,
                } as React.CSSProperties
              }
              onPointerEnter={() => setHot(c.id)}
            />
          ))}
          {roomKcal > 0 && (
            <i
              className="ctx-seg ctx-seg-room"
              style={{ flexGrow: roomKcal, ...corners(false, true) }}
              data-dim={hot !== null || undefined}
              onPointerEnter={() => setHot(null)}
            />
          )}
        </div>
      ) : (
        <div
          className="ctx-grid"
          data-wave={waveAttr}
          style={{
            /* fixed tracks, not fractions: a fraction lands each column on
               its own sub-pixel, and neighbouring squares round to different sizes */
            gridTemplateRows: `repeat(${ROWS}, ${DOT_H}px)`,
            gridTemplateColumns: `repeat(${COLS}, ${DOT_W}px)`,
            gap: GAP,
          }}
          aria-hidden="true"
          onPointerLeave={() => setHot(null)}
        >
          {owners.map((o, i) => (
            <i
              key={waveTick > 0 && delays[i] ? `${i}-${waveTick}` : i}
              className="ctx-dot"
              data-kind={o ?? undefined}
              data-swap={waveTick > 0 && delays[i] ? (o === null ? "drain" : "fill") : undefined}
              data-dim={(hot !== null && o !== hot) || undefined}
              style={
                delays[i]
                  ? ({
                      transitionDelay: `${delays[i]}ms`,
                      animationDelay: `${delays[i]}ms`,
                      "--was": prevOwners[i] === null ? "var(--ctx-empty)" : `var(--k-${prevOwners[i]})`,
                      "--now": o === null ? "var(--ctx-empty)" : `var(--k-${o})`,
                    } as React.CSSProperties)
                  : undefined
              }
              onPointerEnter={() => setHot(o)}
            />
          ))}
        </div>
      )}

      <div className="ctx-chips" onPointerLeave={() => setHot(null)}>
        {kinds.map((c) => (
          <button
            key={c.id}
            type="button"
            className="ctx-chip"
            data-on={hot === c.id || undefined}
            onPointerEnter={() => setHot(c.id)}
            onFocus={() => setHot(c.id)}
            onBlur={() => setHot(null)}
            onClick={() => setHot((prev) => (prev === c.id ? null : c.id))}
          >
            <i className="ctx-swatch" data-kind={c.id} />
            <span>{c.name}</span>
            <span className="tabular-nums opacity-70">{c.grams}g</span>
          </button>
        ))}
      </div>

      {waterMl !== undefined && onAddWater && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Droplet className="size-3.5" />
            Água{" "}
            <strong className="tabular-nums text-foreground">
              {waterMl.toLocaleString("pt-BR")} ml
            </strong>
          </span>
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="outline" className={waterBtnCls} onClick={() => onAddWater(250)}>
              +250 ml
            </Button>
            <Button size="sm" variant="outline" className={waterBtnCls} onClick={() => onAddWater(500)}>
              +500 ml
            </Button>
            {onOpenDiary && (
              <Button size="sm" variant="ghost" className={waterBtnCls} onClick={onOpenDiary}>
                Diário
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
