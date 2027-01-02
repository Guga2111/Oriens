import * as React from "react";

import { motionMs, prefersReducedMotion } from "@/lib/motion";

interface NumberTickerProps {
  value: number;
  /** De onde a contagem parte ao carregar; depois, parte do número que está na tela */
  from?: number;
  format?: (value: number) => string;
  /** Espera antes da primeira contagem, em ms */
  delay?: number;
  /** Troca sem contar, como enquanto se arrasta sobre um gráfico */
  instant?: boolean;
}

const integer = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const easeOut = (t: number) => 1 - (1 - t) ** 4;

/** Número que conta até o valor ao carregar e a cada mudança. O leitor de tela recebe só o valor final. */
function NumberTicker({ value, from = 0, format = integer.format, delay = 0, instant = false }: NumberTickerProps) {
  const [shown, setShown] = React.useState(() => (instant || prefersReducedMotion() ? value : from));
  const current = React.useRef(shown);
  const wait = React.useRef(delay);

  React.useEffect(() => {
    const show = (next: number) => {
      current.current = next;
      setShown(next);
    };
    const start = current.current;
    const duration = motionMs("--motion-number");
    if (instant || start === value || duration === 0 || prefersReducedMotion()) return show(value);

    const begin = performance.now() + wait.current;
    let frame = requestAnimationFrame(function step(now) {
      const progress = Math.min(1, Math.max(0, (now - begin) / duration));
      if (progress > 0) wait.current = 0;
      show(progress === 1 ? value : start + (value - start) * easeOut(progress));
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, instant]);

  return (
    <>
      <span aria-hidden>{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}

export { NumberTicker };
