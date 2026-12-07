import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
}

interface TourRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const SPOTLIGHT_PAD = 6;
const ESTIMATED_CARD_HEIGHT = 188;

function computeTourCardPosition(rect: TourRect | null) {
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 768;
  const width = Math.min(340, Math.max(240, viewportW - 24));
  if (!rect) {
    return {
      width,
      top: Math.max(12, Math.round((viewportH - ESTIMATED_CARD_HEIGHT) / 2)),
      left: Math.max(12, Math.round((viewportW - width) / 2)),
    };
  }
  const placeAbove =
    rect.top + rect.height + ESTIMATED_CARD_HEIGHT + 24 > viewportH &&
    rect.top > ESTIMATED_CARD_HEIGHT + 12;
  const rawTop = placeAbove
    ? rect.top - SPOTLIGHT_PAD - ESTIMATED_CARD_HEIGHT
    : rect.top + rect.height + SPOTLIGHT_PAD + 12;
  const top = Math.max(12, Math.min(viewportH - ESTIMATED_CARD_HEIGHT - 12, rawTop));
  const left = Math.max(12, Math.min(viewportW - width - 12, rect.left));
  return { width, top, left };
}

/**
 * Tour guiado leve no padrão shadcn Tour (sem dependência externa), com recorte
 * spotlight ancorado ao elemento alvo (sem borrar o alvo), navegação por teclado
 * (ArrowLeft/ArrowRight/Escape) e fechamento via Esc ou botão Pular.
 */
export function GuidedTour({ open, steps, onClose }: GuidedTourProps) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<TourRect | null>(null);

  const step = steps[index];

  const measure = useCallback(() => {
    if (!open || !step?.target) {
      setRect(null);
      return;
    }
    const element = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    if (!element) {
      setRect(null);
      return;
    }
    element.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    const bounds = element.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) {
      setRect(null);
      return;
    }
    setRect({
      top: bounds.top,
      left: bounds.left,
      width: bounds.width,
      height: bounds.height,
    });
  }, [open, step]);

  useEffect(() => {
    if (!open) {
      setIndex(0);
      setRect(null);
      return;
    }
    measure();
    const timer = window.setTimeout(measure, 180);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, index, measure]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowRight') {
        setIndex(current => Math.min(steps.length - 1, current + 1));
      } else if (event.key === 'ArrowLeft') {
        setIndex(current => Math.max(0, current - 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, steps.length, onClose]);

  if (!open || !step) return null;

  const isFirst = index === 0;
  const isLast = index === steps.length - 1;
  const position = computeTourCardPosition(rect);

  return (
    <div className="fixed inset-0 z-[60]">
      <div className="fixed inset-0 bg-transparent" onClick={onClose} aria-hidden />

      {rect ? (
        <div
          data-tour-spotlight=""
          aria-hidden
          className="pointer-events-none fixed rounded-lg ring-2 ring-primary transition-all duration-200 motion-reduce:transition-none"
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
          className="pointer-events-none fixed inset-0 bg-foreground/45"
        />
      )}

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="guided-tour-title"
        aria-describedby="guided-tour-description"
        className="fixed z-[61] rounded-xl border bg-card p-4 text-card-foreground shadow-lg transition-all duration-200 motion-reduce:transition-none"
        style={{ top: position.top, left: position.left, width: position.width }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-2xs font-medium text-muted-foreground tabular-nums">
              Tour guiado · {index + 1} de {steps.length}
            </p>
            <h3 id="guided-tour-title" className="mt-0.5 text-sm font-semibold text-foreground">
              {step.title}
            </h3>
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

        <p id="guided-tour-description" className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {step.description}
        </p>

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
                onClick={() => setIndex(current => Math.max(0, current - 1))}
              >
                <ChevronLeft aria-hidden className="size-3.5" />
                Anterior
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              className="h-7 gap-1 px-2.5 text-xs"
              onClick={() =>
                isLast ? onClose() : setIndex(current => Math.min(steps.length - 1, current + 1))
              }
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
      </div>
    </div>
  );
}
