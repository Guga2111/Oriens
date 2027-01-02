import { useRef, useState } from 'react';
import { ChevronRight, Dumbbell, Play, Zap, type LucideIcon } from 'lucide-react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useNow } from '@/hooks/useNow';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { FREE_WORKOUT, clock, exerciseCount, secondsBetween, shortName } from '@/lib/workout';
import { cn } from '@/lib/utils';

interface LiveWorkoutMenuProps {
  /** On a phone the same choice comes up from the bottom, in tall rows within reach of the thumb. */
  compact: boolean;
  /** The one under way; where its start is not known, the sets done say how far it is. */
  live: { name: string; startedAt?: string; progress?: string } | null;
  /** The workout of the routine to do now, when it is not the one under way. */
  next: { name: string; exercises: number } | null;
  busy: boolean;
  onContinue: () => void;
  onStart: () => void;
  onFree: () => void;
}
type Option = { id: string; title: string; detail: string; icon: LucideIcon; current?: boolean; run: () => void };

function OptionText({ option, tall }: { option: Option; tall?: boolean }) {
  return (
    <>
      <span className={cn('flex shrink-0 items-center justify-center rounded-lg', tall ? 'size-9' : 'size-7', option.current ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
        <option.icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate font-medium text-foreground', tall ? 'text-sm' : 'text-xs')}>{option.title}</span>
        <span className={cn('block tabular-nums text-muted-foreground', tall ? 'text-xs' : 'text-2xs')}>{option.detail}</span>
      </span>
    </>
  );
}

/** Opens the live workout: the one under way, the next of the routine or a free one. */
export function LiveWorkoutMenu({ compact, live, next, busy, onContinue, onStart, onFree }: LiveWorkoutMenuProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useReturnFocus(open, triggerRef);
  const now = useNow(open && live?.startedAt !== undefined);
  const options: Option[] = [];
  if (live) options.push({
    id: 'live', title: `Continuar ${shortName(live.name)}`, detail: `Em andamento · ${live.startedAt ? clock(secondsBetween(live.startedAt, now)) : live.progress}`, icon: Play, current: true, run: onContinue,
  });
  if (next) options.push({
    id: 'next', title: next.name, detail: exerciseCount(next.exercises), icon: Dumbbell, run: onStart,
  });
  if (live?.name !== FREE_WORKOUT) options.push({ id: 'free', title: FREE_WORKOUT, detail: 'Escolha os exercícios na hora', icon: Zap, run: onFree });

  if (!compact) return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button type="button" size="sm" disabled={busy}><Play className="fill-current" aria-hidden />Treino ao vivo</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 rounded-2xl p-2">
        <DropdownMenuLabel className="text-xs">Abrir treino ao vivo</DropdownMenuLabel>
        {options.map(option => (
          <DropdownMenuItem key={option.id} onSelect={option.run} className={cn('gap-2.5 rounded-lg px-2.5 py-2', option.current && 'bg-primary/10 focus:bg-primary/15')}>
            <OptionText option={option} />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  return (
    <>
      <Button ref={triggerRef} type="button" size="sm" disabled={busy} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}
        className="relative h-7 gap-1.5 px-2.5 text-xs after:absolute after:-inset-2 max-md:min-h-0 max-md:min-w-0">
        <Play className="size-3.5 fill-current" aria-hidden />Ao vivo
      </Button>
      <ResponsiveDialog open={open} onOpenChange={setOpen} title="Treino ao vivo" className="sm:max-w-sm"
        description={live ? 'Continue de onde parou ou comece outro treino.' : 'Escolha o treino de hoje.'} contentProps={{ onCloseAutoFocus: returnFocus }}>
        <ul className="-mx-2 flex flex-col gap-1">
          {options.map(option => (
            <li key={option.id}>
              <SurfaceButton onClick={() => { setOpen(false); option.run(); }}
                className={cn('flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2.5 transition-colors', option.current ? 'bg-primary/10 hover:bg-primary/15' : 'hover:bg-accent')}>
                <OptionText option={option} tall />
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </SurfaceButton>
            </li>
          ))}
        </ul>
      </ResponsiveDialog>
    </>
  );
}
