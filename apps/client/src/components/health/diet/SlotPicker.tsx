import { Apple, Coffee, Moon, Sparkles, Utensils, type LucideIcon } from 'lucide-react';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { MEALS } from '@/lib/diet';
import { cn } from '@/lib/utils';
import type { MealSlot } from '@/types/health';

const ICONS: Record<MealSlot, LucideIcon> = { BREAKFAST: Coffee, LUNCH: Utensils, SNACK: Apple, DINNER: Moon, SUPPER: Sparkles };

/** The meal that receives what is added. */
export function SlotPicker({ slot, onSlot }: { slot: MealSlot; onSlot: (slot: MealSlot) => void }) {
  return (
    <div role="group" aria-label="Refeição de destino" className="grid grid-cols-5 gap-1">
      {MEALS.map(({ slot: value, short, name }) => {
        const Icon = ICONS[value];
        return (
          <SurfaceButton key={value} aria-pressed={value === slot} aria-label={name} onClick={() => onSlot(value)}
            className={cn('inline-flex items-center justify-center gap-1.5 rounded-lg px-1 text-xs transition-colors focus-visible:ring-inset max-sm:h-12 max-sm:flex-col max-sm:gap-1 max-sm:text-2xs sm:h-9 [&_svg]:size-3.5',
              value === slot ? 'bg-secondary font-medium text-foreground' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground')}>
            <Icon aria-hidden /><span>{short}</span>
          </SurfaceButton>
        );
      })}
    </div>
  );
}
