import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { LineShadowText } from "@/components/ui/line-shadow-text";
import { NumberTicker } from "@/components/ui/number-ticker";
import { fmtInt } from "../data/healthFixtures";
import { Burst, EASE_OUT } from "./Celebration";

const VISIBLE_MS = 3600;
const RING_START = 0.15;
const RING_SEC = 0.9;
/** O check entra quando o último segmento acende */
const CLOSE_AT = RING_START + RING_SEC;
const R = 84;
const CIRC = 2 * Math.PI * R;

interface FinishCelebrationProps {
  title: string;
  done: number;
  total: number;
  volume: number;
  onDone: () => void;
}

/** Cada série do treino é um segmento: as feitas acendem em ordem e o anel fecha no check */
function SetRing({ done, total }: Pick<FinishCelebrationProps, "done" | "total">) {
  const step = CIRC / total;
  const dash = step - Math.min(6, step * 0.3);
  return (
    <svg viewBox="0 0 192 192" className="absolute inset-0 size-full -rotate-90" aria-hidden>
      {Array.from({ length: total }, (_, i) => {
        const segment = { cx: 96, cy: 96, r: R, fill: "none", strokeWidth: 10, strokeDasharray: `${dash} ${CIRC - dash}`, strokeDashoffset: -i * step };
        return (
          <g key={i}>
            <circle {...segment} className="stroke-muted" />
            {i < done && (
              <motion.circle
                {...segment}
                className="stroke-primary"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: RING_START + (i / done) * RING_SEC, duration: 0.18 }}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** Abertura da tela de conclusão: some sozinha ou com um toque, e o volume segue para o relatório */
export function FinishCelebration({ title, done, total, volume, onDone }: FinishCelebrationProps) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    buttonRef.current?.focus({ preventScroll: true });
    const id = setTimeout(() => doneRef.current(), VISIBLE_MS);
    return () => clearTimeout(id);
  }, []);

  const rise = (delay: number) => ({
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { delay, duration: 0.45, ease: EASE_OUT },
  });

  return (
    <div
      onClick={onDone}
      onKeyDown={(e) => e.key === "Escape" && onDone()}
      className="flex h-full flex-col items-center justify-center overflow-hidden bg-card px-6 text-center text-card-foreground"
    >
      <motion.div
        className="relative flex size-48 items-center justify-center"
        animate={{ scale: [1, 1, 1.07, 1] }}
        transition={{ delay: CLOSE_AT, duration: 0.45, times: [0, 0.01, 0.4, 1], ease: EASE_OUT }}
      >
        <Burst delay={CLOSE_AT} />
        <SetRing done={done} total={total} />
        <motion.span
          className="relative flex size-24 items-center justify-center rounded-full bg-primary text-primary-foreground"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 280, damping: 18, delay: CLOSE_AT - 0.05 }}
        >
          <svg viewBox="0 0 24 24" fill="none" className="size-12" aria-hidden>
            <motion.path
              d="M4.5 12.75L9.5 17.75L19.5 6.75"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ delay: CLOSE_AT + 0.12, duration: 0.35, ease: EASE_OUT, opacity: { delay: CLOSE_AT + 0.12, duration: 0.01 } }}
            />
          </svg>
        </motion.span>
      </motion.div>

      <motion.div {...rise(CLOSE_AT + 0.1)} className="mt-8" role="status">
        <p className="text-4xl font-bold tracking-tight">
          Treino <LineShadowText>concluído</LineShadowText>
        </p>
        <h1 className="mt-2 text-sm text-muted-foreground">{title}</h1>
      </motion.div>
      <motion.p {...rise(CLOSE_AT + 0.2)} className="mt-6 text-5xl font-semibold leading-none tabular-nums tracking-tight">
        <NumberTicker value={volume} format={fmtInt} delay={(CLOSE_AT + 0.2) * 1000} />
        <span className="ml-1.5 text-xl font-medium tracking-normal text-muted-foreground">kg</span>
      </motion.p>
      <motion.p {...rise(CLOSE_AT + 0.35)} className="mt-3 text-sm tabular-nums text-muted-foreground">
        {done} de {total} séries
      </motion.p>
      <motion.div {...rise(CLOSE_AT + 0.5)} className="mt-8">
        <Button ref={buttonRef} variant="secondary" className="h-11 px-6" onClick={onDone}>
          Ver resultado
        </Button>
      </motion.div>
    </div>
  );
}
