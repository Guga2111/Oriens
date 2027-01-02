import { useId, useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const ITEM = 36;
const VISIBLE = 5;
const PAGE = 5;
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const daysIn = (year: number, month: number) => new Date(year, month, 0).getDate();
const pad = (n: number) => String(n).padStart(2, "0");

interface WheelProps {
  label: string;
  items: { value: number; text: string }[];
  value: number;
  invalid: boolean;
  describedBy: string;
  className?: string;
  onChange: (value: number) => void;
}

/** Uma coluna: rola com dedo, roda do mouse, arraste, clique ou teclado */
function Wheel({ label, items, value, invalid, describedBy, className, onChange }: WheelProps) {
  const ref = useRef<HTMLDivElement>(null);
  /** Última posição conhecida; só reposiciona quando o valor muda por fora da rolagem */
  const shown = useRef(-1);
  const drag = useRef<{ y: number; top: number; moved: boolean } | null>(null);
  const index = Math.max(0, items.findIndex((it) => it.value === value));

  useLayoutEffect(() => {
    if (!ref.current || shown.current === index) return;
    shown.current = index;
    ref.current.scrollTop = index * ITEM;
  }, [index]);

  const clamp = (i: number) => Math.min(items.length - 1, Math.max(0, i));

  const handleScroll = () => {
    if (!ref.current) return;
    const next = clamp(Math.round(ref.current.scrollTop / ITEM));
    if (next === shown.current) return;
    shown.current = next;
    onChange(items[next].value);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const target = { ArrowUp: index - 1, ArrowDown: index + 1, PageUp: index - PAGE, PageDown: index + PAGE, Home: 0, End: items.length - 1 }[e.key];
    if (target === undefined) return;
    e.preventDefault();
    onChange(items[clamp(target)].value);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, top: e.currentTarget.scrollTop, moved: false };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    // Não depende da captura do ponteiro: a gaveta do celular toma a captura para si
    if (!drag.current || !e.buttons) return;
    const delta = e.clientY - drag.current.y;
    if (Math.abs(delta) > 4) drag.current.moved = true;
    if (!drag.current.moved) return;
    // O encaixe atrapalha o arraste; volta ao soltar
    e.currentTarget.style.scrollSnapType = "none";
    e.currentTarget.scrollTop = drag.current.top - delta;
  };

  const handlePointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.scrollSnapType = "";
  };

  const handleClick = (e: MouseEvent<HTMLDivElement>) => {
    const moved = drag.current?.moved;
    drag.current = null;
    if (moved) return;
    const box = e.currentTarget.getBoundingClientRect();
    const next = clamp(index + Math.round((e.clientY - box.top - box.height / 2) / ITEM));
    // Tocar na linha do meio confirma a data que já está à mostra
    if (next === index) onChange(value);
    else e.currentTarget.scrollTo({ top: next * ITEM, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <div
      ref={ref}
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={Math.min(items[0].value, items[items.length - 1].value)}
      aria-valuemax={Math.max(items[0].value, items[items.length - 1].value)}
      aria-valuetext={items[index].text}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      onScroll={handleScroll}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onClick={handleClick}
      style={{ height: ITEM * VISIBLE, paddingBlock: (ITEM * (VISIBLE - 1)) / 2 }}
      className={cn(
        "relative cursor-grab touch-pan-y snap-y snap-mandatory select-none overflow-y-auto overscroll-contain rounded-lg [scrollbar-width:none] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:cursor-grabbing [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {items.map((it, i) => (
        <div
          key={it.value}
          aria-hidden
          style={{ height: ITEM }}
          className={cn(
            "flex snap-center items-center justify-center text-sm tabular-nums transition-[color,opacity,transform] duration-150 motion-reduce:transition-none",
            i === index ? "text-base font-semibold text-foreground" : "text-muted-foreground",
            Math.abs(i - index) === 1 && "opacity-70",
            Math.abs(i - index) > 1 && "scale-90 opacity-40",
          )}
        >
          {it.text}
        </div>
      ))}
    </div>
  );
}

interface DateWheelPickerProps {
  label: string;
  /** Data ISO; vazio enquanto a pessoa não escolheu */
  value: string;
  /** Data em que a roda para antes da escolha */
  startAt: string;
  minYear: number;
  maxYear: number;
  /** Resumo da escolha, ao lado do rótulo */
  summary?: string;
  hint?: string;
  error?: string;
  onChange: (iso: string) => void;
}

export function DateWheelPicker({ label, value, startAt, minYear, maxYear, summary, hint, error, onChange }: DateWheelPickerProps) {
  const id = useId();
  const [year, month, day] = (value || startAt).split("-").map(Number);
  // Trocar o mês ou o ano ajusta o dia que não existe (31 de abril, 29 de fevereiro)
  const emit = (y: number, m: number, d: number) => onChange(`${y}-${pad(m)}-${pad(Math.min(d, daysIn(y, m)))}`);
  const shared = { invalid: Boolean(error), describedBy: `${id}-note` };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <Label asChild>
          <span id={id}>{label}</span>
        </Label>
        <span role="status" className="text-sm font-medium tabular-nums">{summary}</span>
      </div>
      <div
        role="group"
        aria-labelledby={id}
        // O arraste vertical aqui gira a roda, não fecha o sheet
        data-vaul-no-drag=""
        className={cn("relative grid grid-cols-[1fr_1.6fr_1.2fr] rounded-lg border px-2", error ? "border-now" : "border-input")}
      >
        <div aria-hidden style={{ height: ITEM }} className="pointer-events-none absolute inset-x-2 top-1/2 -translate-y-1/2 rounded-md bg-muted" />
        <Wheel label="Dia" value={day} items={Array.from({ length: daysIn(year, month) }, (_, i) => ({ value: i + 1, text: String(i + 1) }))} onChange={(d) => emit(year, month, d)} {...shared} />
        <Wheel label="Mês" value={month} items={MONTHS.map((text, i) => ({ value: i + 1, text }))} onChange={(m) => emit(year, m, day)} {...shared} />
        <Wheel label="Ano" value={year} items={Array.from({ length: maxYear - minYear + 1 }, (_, i) => ({ value: maxYear - i, text: String(maxYear - i) }))} onChange={(y) => emit(y, month, day)} {...shared} />
      </div>
      <p id={`${id}-note`} role={error ? "alert" : undefined} className={cn("text-xs leading-relaxed empty:hidden", error ? "text-now" : "text-muted-foreground")}>
        {error ?? hint}
      </p>
    </div>
  );
}
