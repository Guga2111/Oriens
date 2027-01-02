import { Link, useLocation } from 'react-router';
import { IconContext } from '@phosphor-icons/react/dist/lib/context';
import { Button } from '@/components/ui/button';
import { SlidingIndicator } from '@/components/ui/sliding-indicator';
import { cn } from '@/lib/utils';
import { appContexts, getAppContext } from './app-contexts';

// Phosphor icons in the rail are filled; lucide icons ignore this and keep their stroke.
const railIcons = { weight: 'fill' } as const;

/** In the phone menu (`mobile`) the current area is orange and the fill slides to the area picked. */
export function AppContextRail({ mobile = false }: { mobile?: boolean }) {
  const { pathname } = useLocation();
  const active = getAppContext(pathname);
  const currentIcon = mobile ? 'bg-primary text-primary-foreground' : 'bg-accent text-foreground group-hover/context:bg-accent';

  return (
    <nav aria-label="Contextos" className="relative flex w-rail shrink-0 flex-col bg-background py-2">
      {mobile && <SlidingIndicator className="rounded-lg bg-primary" />}
      <IconContext.Provider value={railIcons}>
        <ul className="flex min-h-0 flex-1 flex-col items-center gap-2">
          {appContexts.map(context => (
            <li key={context.id} className={cn(context.id === 'settings' && 'mt-auto')}>
              <Button asChild variant="ghost" className="h-auto w-14 flex-col gap-1 px-0 py-1 hover:no-underline [&_svg]:size-5">
                <Link aria-label={context.id === 'settings' ? context.label : undefined} to={context.items[0].url} aria-current={active.id === context.id ? 'page' : undefined} className="group/context">
                  <span data-state={active.id === context.id ? 'active' : 'inactive'} className={cn('flex size-8 items-center justify-center rounded-lg', mobile && 'transition-colors duration-[var(--motion-base)]', active.id === context.id ? currentIcon : 'text-muted-foreground group-hover/context:bg-accent')}>
                    <context.icon aria-hidden />
                  </span>
                  {context.id !== 'settings' && <span className="text-2xs">{context.railLabel}</span>}
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      </IconContext.Provider>
    </nav>
  );
}
