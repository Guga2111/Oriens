import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';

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

const HIGHLIGHT_CLASSES = ['ring-2', 'ring-primary', 'ring-offset-2', 'ring-offset-background', 'relative', 'z-40'];

/**
 * Tour guiado leve no padrão shadcn Tour (sem dependência externa), com destaque
 * visual (spotlight) no elemento alvo, navegação por teclado e fechamento com Esc.
 */
export function GuidedTour({ open, steps, onClose }: GuidedTourProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  const step = steps[index];

  useEffect(() => {
    if (!open || !step?.target) return;
    const element = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    if (!element) return;
    element.classList.add(...HIGHLIGHT_CLASSES);
    element.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    return () => {
      element.classList.remove(...HIGHLIGHT_CLASSES);
    };
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open || !step) return null;

  const isFirst = index === 0;
  const isLast = index === steps.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end bg-background/50 p-4 backdrop-blur-[1px] sm:p-6">
      <Card
        role="dialog"
        aria-modal="false"
        aria-labelledby="guided-tour-title"
        aria-describedby="guided-tour-description"
        className="w-full max-w-md border-primary/40 shadow-lg"
      >
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-2">
          <div className="flex items-center gap-2">
            <Sparkles aria-hidden className="size-4 shrink-0 text-primary" />
            <div>
              <p className="text-xs font-medium text-muted-foreground tabular-nums">
                Tour guiado · {index + 1} de {steps.length}
              </p>
              <CardTitle id="guided-tour-title" className="text-base font-medium">
                {step.title}
              </CardTitle>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7 shrink-0"
            aria-label="Fechar tour guiado"
            onClick={onClose}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </CardHeader>

        <CardContent className="pb-3">
          <p id="guided-tour-description" className="text-sm leading-relaxed text-muted-foreground">
            {step.description}
          </p>
        </CardContent>

        <CardFooter className="flex items-center justify-between gap-2 pt-0">
          <div className="flex items-center gap-1" aria-hidden>
            {steps.map((item, dotIndex) => (
              <span
                key={item.id}
                className={
                  dotIndex === index
                    ? 'h-1.5 w-4 rounded-full bg-primary transition-all'
                    : 'size-1.5 rounded-full bg-muted-foreground/30'
                }
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIndex(current => Math.max(0, current - 1))}
              >
                <ChevronLeft aria-hidden className="size-3.5" />
                Anterior
              </Button>
            )}
            {isLast ? (
              <Button type="button" size="sm" onClick={onClose}>
                Concluir
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => setIndex(current => Math.min(steps.length - 1, current + 1))}
              >
                Próximo
                <ChevronRight aria-hidden className="size-3.5" />
              </Button>
            )}
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}
