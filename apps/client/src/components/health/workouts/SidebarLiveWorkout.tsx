import { Link } from 'react-router';
import { SidebarFooter } from '@/components/ui/sidebar';
import { useNow } from '@/hooks/useNow';
import { useCurrentSession } from '@/hooks/useWorkoutSession';
import { LIVE_PATH, clock, secondsBetween, shortName } from '@/lib/workout';

const Elapsed = ({ startedAt }: { startedAt: string }) => clock(secondsBetween(startedAt, useNow()));

/** The way back to the workout under way, from any tab of Saúde. */
export function SidebarLiveWorkout() {
  const { data: live } = useCurrentSession();
  if (!live) return null;
  return (
    <SidebarFooter className="border-t border-sidebar-border p-3">
      <Link to={`${LIVE_PATH}/${live.id}`} className="flex w-full items-center gap-2.5 rounded-lg p-2 transition-colors hover:bg-sidebar-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring max-desktop:min-h-10">
        <span className="mx-1 size-2 shrink-0 rounded-full bg-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold text-foreground">Treino ao vivo</span>
          <span className="block truncate text-2xs tabular-nums text-muted-foreground">{shortName(live.name)} · <Elapsed startedAt={live.startedAt} /></span>
        </span>
      </Link>
    </SidebarFooter>
  );
}
