import type { ReactNode } from 'react';
import { CircleHelp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export const TREND_HELP = 'A tendência é uma média do seu peso que dá mais valor aos dias recentes. Ela suaviza oscilações de água e sal, por isso muda bem menos que a balança.';

/** What a term means, by touch, mouse or keyboard. */
export function HelpTip({ term, children }: { term: string; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button" variant="ghost" size="icon" aria-label={`O que significa ${term}?`}
          className="relative size-5 shrink-0 rounded-full after:absolute after:-inset-3 max-md:min-h-0 max-md:min-w-0 [&_svg]:size-3.5"
        >
          <CircleHelp aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={16} className="w-64 p-3 text-xs leading-relaxed">{children}</PopoverContent>
    </Popover>
  );
}
