import { useEffect, useRef } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LineShadowText } from "@/components/ui/line-shadow-text";
import { NumberTicker } from "@/components/ui/number-ticker";
import { fmt1 } from "../data/healthFixtures";
import { Burst, EASE_OUT } from "./Celebration";
import { useViewportModal } from "./ResponsiveModal";

export interface PrRecord {
  exercise: string;
  kg: number;
  reps: number;
  previousKg: number;
}

const VISIBLE_MS = 5000;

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
              {!reduced && <Burst delay={0.22} />}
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
              <DialogPrimitive.Title className="mt-4 text-4xl font-bold tracking-tight">
                Parabéns, <LineShadowText>novo PR!</LineShadowText>
              </DialogPrimitive.Title>
              <p className="mt-2 text-sm text-muted-foreground">{record.exercise}</p>
            </motion.div>

            <motion.p {...rise(0.42)} className="mt-6 text-6xl font-semibold leading-none tabular-nums tracking-tight">
              <NumberTicker value={record.kg} from={record.previousKg} format={fmt1} delay={500} />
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
