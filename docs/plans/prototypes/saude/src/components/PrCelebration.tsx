import { useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fmt1 } from "../data/healthFixtures";
import { useViewportModal } from "./ResponsiveModal";

export interface PrRecord {
  exercise: string;
  kg: number;
  reps: number;
  previousKg: number;
}

const VISIBLE_MS = 5000;
const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const CONFETTI_COLORS = ["bg-primary", "bg-now", "bg-positive", "bg-chart-4"];

/** Trajetórias fixas: o ângulo dourado espalha as peças sem depender de sorteio a cada render */
const CONFETTI = Array.from({ length: 44 }, (_, i) => {
  const angle = (i * 137.5 * Math.PI) / 180;
  const reach = 110 + ((i * 47) % 130);
  return {
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach - 50,
    fall: 150 + ((i * 31) % 120),
    spin: ((i % 2 ? 1 : -1) * (200 + ((i * 53) % 360))),
    delay: 0.28 + (i % 6) * 0.018,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    shape: i % 3 === 0 ? "size-2 rounded-full" : i % 3 === 1 ? "h-3 w-1.5 rounded-sm" : "h-1.5 w-3 rounded-sm",
  };
});

/** Comemora a série com carga acima do recorde; some sozinha e não interrompe o descanso */
export function PrCelebration({ record, onClose }: { record: PrRecord | null; onClose: () => void }) {
  return <AnimatePresence>{record && <Celebration key={`${record.exercise}-${record.kg}`} record={record} onClose={onClose} />}</AnimatePresence>;
}

function Celebration({ record, onClose }: { record: PrRecord; onClose: () => void }) {
  const { portalContainer } = useViewportModal();
  const reduced = useReducedMotion();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const id = setTimeout(() => closeRef.current(), VISIBLE_MS);
    return () => clearTimeout(id);
  }, []);

  const rise = (delay: number) =>
    reduced
      ? {}
      : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.45, ease: EASE_OUT } };

  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal forceMount container={portalContainer}>
        <DialogPrimitive.Content
          asChild
          forceMount
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            buttonRef.current?.focus({ preventScroll: true });
          }}
        >
          <motion.div
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="absolute inset-0 z-[80] flex flex-col items-center justify-center overflow-hidden bg-background/90 px-6 text-center backdrop-blur-md focus:outline-none"
          >
            <div className="relative flex size-36 items-center justify-center">
              {!reduced && <Burst />}
              <motion.div
                initial={reduced ? false : { scale: 0, rotate: -35 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 13, delay: 0.12 }}
                className="relative flex size-24 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg"
              >
                <motion.span
                  animate={reduced ? undefined : { rotate: [0, -12, 10, -6, 0] }}
                  transition={{ delay: 0.6, duration: 0.7, ease: "easeInOut" }}
                >
                  <Trophy className="size-11" strokeWidth={1.75} aria-hidden />
                </motion.span>
              </motion.div>
            </div>

            <motion.div {...rise(0.3)}>
              <DialogPrimitive.Title className="mt-4 text-2xl font-semibold tracking-tight">Parabéns, novo PR!</DialogPrimitive.Title>
              <p className="mt-1 text-sm text-muted-foreground">{record.exercise}</p>
            </motion.div>

            <motion.p {...rise(0.42)} className="mt-6 text-6xl font-semibold leading-none tabular-nums tracking-tight">
              <CountUp from={record.previousKg} to={record.kg} instant={Boolean(reduced)} />
              <span className="ml-1.5 text-xl font-medium tracking-normal text-muted-foreground">kg × {record.reps}</span>
            </motion.p>

            <motion.div {...rise(0.95)}>
              <DialogPrimitive.Description className="mt-4 text-sm tabular-nums text-muted-foreground">
                <strong className="font-semibold text-positive">+{fmt1(record.kg - record.previousKg)} kg</strong> sobre o recorde de{" "}
                {fmt1(record.previousKg)} kg
              </DialogPrimitive.Description>
            </motion.div>

            <motion.div {...rise(1.1)} className="mt-8">
              <Button ref={buttonRef} variant="secondary" onClick={onClose} className="h-11 rounded-xl px-6">
                Continuar treino
              </Button>
            </motion.div>
          </motion.div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Ondas de choque, raios e confete que saem do troféu */
function Burst() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {[0, 0.14, 0.28].map((delay) => (
        <motion.span
          key={delay}
          className="absolute inset-6 rounded-full border-2 border-primary"
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 3.4, opacity: [0, 0.55, 0] }}
          transition={{ delay: 0.22 + delay, duration: 1.1, ease: "easeOut" }}
        />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <span key={i} className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transform: `rotate(${i * 30}deg)` }}>
          <motion.span
            className="absolute -left-0.5 h-6 w-1 origin-bottom rounded-full bg-now"
            initial={{ y: -48, scaleY: 0, opacity: 0 }}
            animate={{ y: [-48, -84, -104], scaleY: [0, 1, 0], opacity: [0, 1, 0] }}
            transition={{ delay: 0.26, duration: 0.75, ease: "easeOut" }}
          />
        </span>
      ))}
      {CONFETTI.map((c, i) => (
        <motion.span
          key={i}
          className={cn("absolute left-1/2 top-1/2", c.shape, c.color)}
          initial={{ x: 0, y: 0, scale: 0, opacity: 0, rotate: 0 }}
          animate={{ x: [0, c.x, c.x * 1.12], y: [0, c.y, c.y + c.fall], scale: [0, 1, 0.8], opacity: [0, 1, 0], rotate: c.spin }}
          transition={{ delay: c.delay, duration: 2.1, times: [0, 0.32, 1], ease: ["easeOut", "easeIn"], rotate: { duration: 2.1, delay: c.delay, ease: "linear" } }}
        />
      ))}
    </div>
  );
}

function CountUp({ from, to, instant }: { from: number; to: number; instant: boolean }) {
  const [value, setValue] = useState(instant ? to : from);
  useEffect(() => {
    if (instant) return;
    const controls = animate(from, to, { delay: 0.5, duration: 0.7, ease: EASE_OUT, onUpdate: setValue });
    return () => controls.stop();
  }, [from, to, instant]);
  return (
    <>
      <span aria-hidden>{fmt1(value)}</span>
      <span className="sr-only">{fmt1(to)}</span>
    </>
  );
}
