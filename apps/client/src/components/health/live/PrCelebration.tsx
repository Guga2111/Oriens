import { useEffect, useRef, useState, type RefObject } from 'react';
import { Trophy } from 'lucide-react';
import { Burst } from '@/components/health/live/Burst';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { LineShadowText } from '@/components/ui/line-shadow-text';
import { NumberTicker } from '@/components/ui/number-ticker';
import { useLatest } from '@/hooks/useLatest';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { after } from '@/lib/motion';
import { formatWeight, type NewRecord } from '@/lib/workout';

const VISIBLE_MS = 5000;

/** Celebrates a set heavier than the record. Leaves by itself, by a touch or Esc, and never stops the rest. */
export function PrCelebration({ record, onClose, fallback }: {
  record: NewRecord | null;
  onClose: () => void;
  /** Where the focus goes when what had it is gone. */
  fallback: RefObject<HTMLElement>;
}) {
  // Stays while the screen fades.
  const [shown, setShown] = useState(record);
  if (record && record !== shown) setShown(record);
  const button = useRef<HTMLButtonElement>(null);
  const onCloseRef = useLatest(onClose);
  const returnFocus = useReturnFocus(record !== null, fallback);
  useEffect(() => {
    if (!record) return;
    const timer = window.setTimeout(() => onCloseRef.current(), VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [record, onCloseRef]);

  if (!shown) return null;
  return (
    <Dialog open={record !== null} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent key={shown.setId} showClose={false} onClick={onClose} onCloseAutoFocus={returnFocus}
        onOpenAutoFocus={event => { event.preventDefault(); button.current?.focus({ preventScroll: true }); }}
        className="inset-0 left-0 top-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col items-center justify-center gap-0 overflow-hidden border-0 bg-background/95 px-6 text-center shadow-none backdrop-blur-md data-[state=closed]:slide-out-to-left-0 data-[state=closed]:slide-out-to-top-0 data-[state=closed]:zoom-out-100 data-[state=open]:slide-in-from-left-0 data-[state=open]:slide-in-from-top-0 data-[state=open]:zoom-in-100 focus:outline-none sm:rounded-none">
        <div className="relative flex size-36 items-center justify-center">
          <Burst delay={220} />
          <span className="t-pop relative flex size-24 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg" style={after(120)}>
            <span className="t-wiggle" style={after(600)}><Trophy className="size-11" strokeWidth={1.75} aria-hidden /></span>
          </span>
        </div>
        <div className="t-rise" style={after(300)}>
          <DialogTitle className="mt-4 text-4xl font-bold leading-tight tracking-tight">Parabéns, <LineShadowText>novo PR!</LineShadowText></DialogTitle>
          <p className="mt-2 break-words text-sm text-muted-foreground">{shown.exercise}</p>
        </div>
        <p className="t-rise mt-6 text-6xl font-semibold leading-none tabular-nums tracking-tight" style={after(420)}>
          <NumberTicker value={shown.weightKg} from={shown.previousKg} format={formatWeight} delay={500} />
          <span className="ml-1.5 text-xl font-medium tracking-normal text-muted-foreground">kg × {shown.reps}</span>
        </p>
        <DialogDescription className="t-rise mt-4 tabular-nums" style={after(950)}>
          <span className="sr-only">{shown.exercise}, {formatWeight(shown.weightKg)} kg por {shown.reps} repetições: </span>
          <strong className="font-semibold text-positive">+{formatWeight(shown.weightKg - shown.previousKg)} kg</strong> sobre o recorde de {formatWeight(shown.previousKg)} kg
        </DialogDescription>
        <div className="t-rise mt-8" style={after(1100)}>
          <Button ref={button} type="button" variant="secondary" className="h-11 px-6">Continuar treino</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
