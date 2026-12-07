import { Link, useLocation, useSearchParams } from 'react-router';
import { ChartGantt, ChevronDown, ChevronRight, LayoutDashboard, ListTree, Plus } from 'lucide-react';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from '@/components/ui/sidebar';
import { useGoalsTree } from '@/hooks/useGoals';
import { goalViewFromParam, isActiveGoalStatus, resolveGoalIcon } from '@/lib/goal-icons';
import type { GoalViewMode } from '@/types/goals';

const GOAL_VIEWS: readonly { value: GoalViewMode; label: string; icon: typeof LayoutDashboard }[] = [
  { value: 'summary', label: 'Resumo', icon: LayoutDashboard },
  { value: 'checklist', label: 'Checklist', icon: ListTree },
  { value: 'roadmap', label: 'Roadmap', icon: ChartGantt },
];

export function SidebarGoals({ onNewGoal }: { onNewGoal: () => void }) {
  const tree = useGoalsTree();
  const { pathname } = useLocation();
  const [params] = useSearchParams();

  const onGoalsRoute = pathname.replace(/\/$/, '') === '/goals';
  const currentView = goalViewFromParam(params.get('view'));
  const currentGoalId = Number(params.get('goal')) || null;
  const activeGoals = (tree.data?.goals ?? []).filter(goal => isActiveGoalStatus(goal.status));

  return (
    <Collapsible defaultOpen className="group/goals">
      <SidebarGroup>
        <SidebarGroupLabel asChild>
          <CollapsibleTrigger className="relative pr-16 max-desktop:min-h-10 max-desktop:pr-24">
            Metas
            <ChevronDown
              aria-hidden
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground transition-transform group-data-[state=closed]/goals:-rotate-90 motion-reduce:transition-none"
            />
          </CollapsibleTrigger>
        </SidebarGroupLabel>
        <SidebarGroupAction
          showOnHover
          type="button"
          className="right-9 top-2.5 size-7 after:inset-0 max-desktop:top-2 max-desktop:size-10"
          aria-label="Criar meta"
          onClick={onNewGoal}
        >
          <Plus aria-hidden className="text-muted-foreground" />
        </SidebarGroupAction>
        <CollapsibleContent>
          <SidebarGroupContent>
            <WorkFeedback error={tree.error} retry={() => void tree.refetch()} />
            <SidebarMenu>
              {tree.isPending ? (
                <SidebarMenuItem>
                  <SidebarMenuSkeleton showIcon />
                  <span className="sr-only" role="status">
                    Carregando metas…
                  </span>
                </SidebarMenuItem>
              ) : (
                activeGoals.map(goal => {
                  const active = onGoalsRoute && currentGoalId === goal.id;
                  const GoalIcon = resolveGoalIcon(goal.icon);
                  return (
                    <SidebarMenuItem key={goal.id}>
                      <Collapsible key={String(active)} defaultOpen={active} className="group/goal">
                        <CollapsibleTrigger asChild>
                          <SidebarMenuButton className="relative pr-8 max-desktop:min-h-10 [&>svg:last-child]:size-3.5">
                            <GoalIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                            <span className="truncate">{goal.title}</span>
                            <ChevronRight
                              aria-hidden
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground group-data-[state=open]/goal:rotate-90"
                            />
                          </SidebarMenuButton>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <SidebarMenuSub>
                            {GOAL_VIEWS.map(view => {
                              const ViewIcon = view.icon;
                              const isCurrent = active && currentView === view.value;
                              return (
                                <SidebarMenuSubItem key={view.value}>
                                  <SidebarMenuSubButton asChild isActive={isCurrent} className="max-desktop:min-h-10">
                                    <Link
                                      to={`/goals?view=${view.value}&goal=${goal.id}`}
                                      aria-current={isCurrent ? 'page' : undefined}
                                    >
                                      <ViewIcon aria-hidden />
                                      <span>{view.label}</span>
                                    </Link>
                                  </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                              );
                            })}
                          </SidebarMenuSub>
                        </CollapsibleContent>
                      </Collapsible>
                    </SidebarMenuItem>
                  );
                })
              )}
            </SidebarMenu>
            {!tree.isPending && !tree.error && activeGoals.length === 0 && (
              <p className="px-2 py-3 text-sm text-muted-foreground">Nenhuma meta ativa.</p>
            )}
          </SidebarGroupContent>
        </CollapsibleContent>
      </SidebarGroup>
    </Collapsible>
  );
}
