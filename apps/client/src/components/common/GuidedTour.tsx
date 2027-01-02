import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLatest } from '@/hooks/useLatest';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { prefersReducedMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';

export interface TourStep {
  id: string;
  target?: string;
  title: string;
  description: string;
}

interface GuidedTourProps {
  open: boolean;
  steps: readonly TourStep[];
  onClose: () => void;
  /** O passo mudou: um tour que percorre telas leva até a dele. */
  onStep?: (step: TourStep) => void;
  /** Where the focus goes on closing when what had it before the tour is gone, such as a dialog that opened the tour. */
  fallbackFocus?: React.RefObject<HTMLElement>;
}

interface TourRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const SPOTLIGHT_PAD = 6;
const ESTIMATED_CARD_HEIGHT = 188;
const MEASURE_MS = 180;
/** Quanto esperar por um alvo que ainda vai aparecer, como o de uma tela que carrega. */
const TARGET_TRIES = 25;

function computeTourCardPosition(rect: TourRect | null, cardHeight: number) {
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 768;
  const width = Math.min(340, Math.max(240, viewportW - 24));
  if (!rect) {
    return {
      width,
      top: Math.max(12, Math.round((viewportH - cardHeight) / 2)),
      left: Math.max(12, Math.round((viewportW - width) / 2)),
    };
  }
  const placeAbove =
    rect.top + rect.height + cardHeight + 24 > viewportH &&
    rect.top > cardHeight + 12;
  const rawTop = placeAbove
    ? rect.top - SPOTLIGHT_PAD - cardHeight
    : rect.top + rect.height + SPOTLIGHT_PAD + 12;
  const top = Math.max(12, Math.min(viewportH - cardHeight - 12, rawTop));
  const left = Math.max(12, Math.min(viewportW - width - 12, rect.left));
  return { width, top, left };
}

/**
 * Tour guiado das telas: recorta o elemento de cada passo (`data-tour`) e explica ao lado. O Dialog do Radix prende o
 * foco; as setas trocam de passo e Esc, Pular ou um clique fora fecham.
 */
export function GuidedTour({ open, steps, onClose, onStep, fallbackFocus }: GuidedTourProps) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<TourRect | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const returnFocus = useReturnFocus(open, fallbackFocus);

  const step = steps[index];

  // Closed, it goes back to the first step for the next opening.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setIndex(0);
      setRect(null);
    }
  }

  const onStepRef = useLatest(onStep);
  useEffect(() => { if (open && step) onStepRef.current?.(step); }, [open, step, onStepRef]);

  const [cardHeight, setCardHeight] = useState(ESTIMATED_CARD_HEIGHT);
  useLayoutEffect(() => { setCardHeight(cardRef.current?.offsetHeight || ESTIMATED_CARD_HEIGHT); }, [open, index, rect]);

  /** Diz se o alvo está na tela. */
  const measure = useCallback(() => {
    if (!open || !step?.target) {
      setRect(null);
      return !step?.target;
    }
    const element = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    if (!element) {
      setRect(null);
      return false;
    }
    element.scrollIntoView?.({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    const bounds = element.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) {
      setRect(null);
      return false;
    }
    setRect({
      top: bounds.top,
      left: bounds.left,
      width: bounds.width,
      height: bounds.height,
    });
    return true;
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    let timer: number;
    const settle = (tries: number, found: boolean) => {
      if (tries > 0) timer = window.setTimeout(() => { const now = measure(); settle(found ? 0 : tries - 1, now); }, MEASURE_MS);
    };
    settle(TARGET_TRIES, measure());
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, index, measure]);

  if (!step) return null;

  const move = (delta: number) => setIndex(current => Math.min(steps.length - 1, Math.max(0, current + delta)));
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') move(1);
    else if (event.key === 'ArrowLeft') move(-1);
  };

  const isFirst = index === 0;
  const isLast = index === steps.length - 1;
  const position = computeTourCardPosition(rect, cardHeight);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <DialogPrimitive.Portal>
        {rect ? (
          <div
            data-tour-spotlight=""
            aria-hidden
            className="pointer-events-none fixed z-[60] rounded-lg ring-2 ring-primary transition-all duration-200 motion-reduce:transition-none"
            style={{
              top: rect.top - SPOTLIGHT_PAD,
              left: rect.left - SPOTLIGHT_PAD,
              width: rect.width + SPOTLIGHT_PAD * 2,
              height: rect.height + SPOTLIGHT_PAD * 2,
              boxShadow: '0 0 0 9999px hsl(var(--foreground) / 0.45)',
            }}
          />
        ) : (
          <div
            data-tour-scrim=""
            aria-hidden
            className="pointer-events-none fixed inset-0 z-[60] bg-foreground/45"
          />
        )}

        <DialogPrimitive.Content
          ref={cardRef}
          aria-modal="true"
          onKeyDown={handleKeyDown}
          onOpenAutoFocus={event => {
            // The card itself, so a screen reader starts from the title and no button looks chosen.
            event.preventDefault();
            cardRef.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={returnFocus}
          className="fixed z-[61] rounded-xl border bg-card p-4 text-card-foreground shadow-lg outline-none transition-all duration-200 motion-reduce:transition-none"
          style={{ top: position.top, left: position.left, width: position.width }}
        >
          <div className="flex items-start justify-between gap-2">
            <div aria-live="polite">
              <p className="text-2xs font-medium text-muted-foreground tabular-nums">
                Tour guiado · {index + 1} de {steps.length}
              </p>
              <DialogPrimitive.Title className="mt-0.5 text-sm font-semibold text-foreground">
                {step.title}
              </DialogPrimitive.Title>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="-mr-1.5 -mt-1.5 size-7 shrink-0 text-muted-foreground"
              aria-label="Fechar tour guiado"
              onClick={onClose}
            >
              <X aria-hidden className="size-3.5" />
            </Button>
          </div>

          <DialogPrimitive.Description className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            {step.description}
          </DialogPrimitive.Description>

          <div className="mt-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1" aria-hidden>
              {steps.map((item, dotIndex) => (
                <span
                  key={item.id}
                  className={cn(
                    'h-1.5 rounded-full transition-all',
                    dotIndex === index ? 'w-4 bg-primary' : 'w-1.5 bg-muted-foreground/30',
                  )}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {isFirst ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground"
                  onClick={onClose}
                >
                  Pular
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 px-2 text-xs"
                  onClick={() => move(-1)}
                >
                  <ChevronLeft aria-hidden className="size-3.5" />
                  Anterior
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                className="h-7 gap-1 px-2.5 text-xs"
                onClick={() => (isLast ? onClose() : move(1))}
              >
                {isLast ? (
                  'Concluir'
                ) : (
                  <>
                    Próximo
                    <ChevronRight aria-hidden className="size-3.5" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
