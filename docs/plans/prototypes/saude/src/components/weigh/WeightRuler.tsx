import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { clampKg, compareToLast, KG_MAX, KG_MIN, WeightInput } from "./shared";
import { fmt1 } from "../../data/healthFixtures";

/** Largura de 0,1 kg */
const TICK = 10;
const SETTLE_MS = 140;
const LABELS = Array.from({ length: KG_MAX - KG_MIN + 1 }, (_, i) => KG_MIN + i);
const xOf = (kg: number) => Math.round((kg - KG_MIN) * 10) * TICK;
const lines = (every: number, height: string, token: string) =>
  `linear-gradient(90deg, hsl(var(${token})) 0 ${every === TICK ? 1 : 2}px, transparent 0) 0 0 / ${every}px ${height} repeat-x`;
const TICKS = [lines(TICK * 10, "32px", "--foreground"), lines(TICK * 5, "22px", "--muted-foreground"), lines(TICK, "14px", "--input")].join(", ");

interface WeightRulerProps {
  text: string;
  /** null enquanto o texto não é um peso válido */
  kg: number | null;
  lastKg: number;
  onText: (text: string) => void;
}

/** Régua de balança; o ponteiro fica parado e a escala corre por baixo */
export function WeightRuler({ text, kg, lastKg, onText }: WeightRulerProps) {
  const ref = useRef<HTMLDivElement>(null);
  /** Último peso mostrado pela régua, para não brigar com a rolagem em andamento */
  const shown = useRef<number | null>(null);
  const settle = useRef(0);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const value = kg ?? lastKg;

  useLayoutEffect(() => {
    if (!ref.current || kg === null || shown.current === kg) return;
    shown.current = kg;
    ref.current.scrollLeft = xOf(kg);
  }, [kg]);

  useEffect(() => () => window.clearTimeout(settle.current), []);

  const handleScroll = () => {
    const el = ref.current;
    if (!el) return;
    const next = clampKg(KG_MIN + Math.round(el.scrollLeft / TICK) / 10);
    if (next !== shown.current) {
      shown.current = next;
      onText(fmt1(next));
    }
    // Ao parar, encosta na marca mais próxima
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      if (!drag.current) el.scrollLeft = xOf(next);
    }, SETTLE_MS);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const delta = { ArrowLeft: -0.1, ArrowDown: -0.1, ArrowRight: 0.1, ArrowUp: 0.1, PageDown: -1, PageUp: 1 }[e.key];
    if (delta === undefined) return;
    e.preventDefault();
    onText(fmt1(clampKg(value + delta)));
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft };
  };
  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current && e.buttons) e.currentTarget.scrollLeft = drag.current.left - (e.clientX - drag.current.x);
  };
  const handlePointerEnd = () => {
    drag.current = null;
    handleScroll();
  };

  return (
    <div className="flex flex-col items-center">
      <WeightInput value={text} onChange={(e) => onText(e.target.value.replace(/[^\d.,]/g, ""))} aria-invalid={kg === null} />
      <p className="mt-2 text-sm tabular-nums text-muted-foreground">{compareToLast(kg, lastKg)}</p>
      <div className="relative mt-5 w-full" data-vaul-no-drag="">
        <div
          ref={ref}
          role="slider"
          tabIndex={0}
          aria-label="Régua de peso"
          aria-valuemin={KG_MIN}
          aria-valuemax={KG_MAX}
          aria-valuenow={value}
          aria-valuetext={`${fmt1(value)} kg`}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          onWheel={(e) => {
            // A roda comum do mouse também gira a régua
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += Math.sign(e.deltaY) * TICK;
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className="flex h-16 cursor-grab touch-pan-x select-none overflow-x-auto overscroll-contain rounded-lg [mask-image:linear-gradient(90deg,transparent,black_22%,black_78%,transparent)] [scrollbar-width:none] focus:outline-none active:cursor-grabbing peer [&::-webkit-scrollbar]:hidden"
        >
          <span className="w-1/2 shrink-0" aria-hidden />
          <div className="relative h-full shrink-0" style={{ width: xOf(KG_MAX) + 2, background: TICKS }} aria-hidden>
            {LABELS.map((n) => (
              <span key={n} style={{ left: xOf(n) }} className="absolute top-10 -translate-x-1/2 text-xs tabular-nums text-muted-foreground">
                {n}
              </span>
            ))}
          </div>
          <span className="w-1/2 shrink-0" aria-hidden />
        </div>
        <span className="pointer-events-none absolute -top-1.5 left-1/2 h-10 w-1 -translate-x-1/2 rounded-full bg-primary ring-2 ring-card peer-focus-visible:ring-4 peer-focus-visible:ring-ring" aria-hidden />
      </div>
    </div>
  );
}
