import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router';
import { CalendarDays, Maximize2, Minimize2 } from 'lucide-react';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { GoalTimelineGroup, goalTimelineSidebarCell } from '@/components/goals/GoalTimelineGroup';
import { ObjectiveStatusIcon } from '@/components/projects/ObjectiveProperties';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { useTimelineScroll } from '@/hooks/useTimelineScroll';
import { formatLongDate } from '@/lib/date';
import { goalStatusLabel, resolveGoalIcon } from '@/lib/goal-icons';
import {
  goalTimelineWindow,
  layoutGoalTimeline,
  type GoalTimelineUndatedItem,
} from '@/lib/goal-timeline';
import {
  lowerSegments,
  OBJECTIVE_SCALES,
  parseObjectiveScale,
  upperSegments,
  type ObjectiveScale,
} from '@/lib/objective-timeline';
import { dayIndex, gridColumn, type TimelineWindow } from '@/lib/timeline';
import { cn } from '@/lib/utils';
import type { GoalTreeNode } from '@/types/goals';

const GRID: Record<ObjectiveScale, string> = {
  week: 'grid-cols-objective-timeline-week',
  month: 'grid-cols-objective-timeline-month',
  quarter: 'grid-cols-objective-timeline-quarter',
};

export function GoalTimelineSkeleton() {
  return (
    <div
      className="flex flex-col gap-4 rounded-lg border bg-card p-4"
      role="status"
      aria-label="Carregando roadmap de metas"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Skeleton className="h-4 w-32" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-8 w-16" />
        </div>
      </div>
      <Skeleton className="h-12 w-full" />
      <div className="space-y-2">
        {[0, 1, 2, 3, 4].map(item => (
          <Skeleton key={item} className="h-11 w-full" />
        ))}
      </div>
    </div>
  );
}

function GoalTimelineGridHeader({
  scale,
  grid,
  period,
  todayColumn,
}: {
  scale: ObjectiveScale;
  grid: string;
  period: TimelineWindow;
  todayColumn: number | null;
}) {
  const upper = upperSegments(scale, period);
  const lower = lowerSegments(scale, period);

  return (
    <div aria-hidden className={cn('relative grid h-12 grid-rows-2 border-b text-muted-foreground', grid)}>
      <div
        data-timeline-label
        className={cn(goalTimelineSidebarCell, 'row-span-2 justify-between gap-3 px-3 text-xs font-medium sm:px-4')}
      >
        <span>Meta / Marco</span>
        <span className="hidden sm:inline">Duração</span>
      </div>
      {upper.map(segment => (
        <div
          key={segment.key}
          style={{ gridColumn: gridColumn(segment) }}
          className="row-start-1 flex min-w-0 items-center justify-between gap-2 px-2"
        >
          {segment.aside && <span className="order-last shrink-0 text-2xs">{segment.aside}</span>}
          <span className="sticky left-objective-timeline-sidebar truncate bg-card pr-2 text-xs font-medium capitalize text-foreground">
            {segment.label}
          </span>
        </div>
      ))}
      {lower.map((segment, index) => {
        const isToday = scale === 'week' && segment.column === todayColumn;
        return (
          <div
            key={segment.key}
            style={{ gridColumn: gridColumn(segment) }}
            className={cn(
              'row-start-2 flex min-w-0 items-center gap-1 truncate px-1 text-2xs',
              segment.aside ? 'justify-between' : 'px-2',
              index > 0 && 'border-l border-muted',
            )}
          >
            <span className="truncate capitalize">{segment.label}</span>
            {segment.aside && (
              <span
                className={cn(
                  'rounded-sm px-1 tabular-nums text-foreground',
                  isToday && 'bg-now font-semibold text-background',
                )}
              >
                {segment.aside}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function GoalTimelineUndatedList({
  items,
  hasDatedItems,
  onOpenGoalDetail,
}: {
  items: GoalTimelineUndatedItem[];
  hasDatedItems: boolean;
  onOpenGoalDetail: (goal: GoalTreeNode, milestoneId?: number | null) => void;
}) {
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="roadmap-undated-heading" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="roadmap-undated-heading" className="text-sm font-semibold text-foreground">
          Sem prazo ({items.length})
        </h2>
        <p className="text-xs text-muted-foreground">
          {hasDatedItems
            ? 'Clique em um item para abrir os detalhes e definir datas.'
            : 'Defina datas de início ou término nos detalhes para exibir a barra na linha do tempo.'}
        </p>
      </div>
      <ul className="divide-y rounded-lg border bg-card" aria-label="Metas e marcos sem prazo">
        {items.map(item => {
          const Icon = item.kind === 'goal' ? resolveGoalIcon(item.goal.icon) : null;
          return (
            <li key={item.key}>
              <Button
                type="button"
                variant="ghost"
                className="h-auto min-h-11 w-full justify-between gap-3 rounded-none px-3 py-2.5 text-left font-normal first:rounded-t-lg last:rounded-b-lg"
                onClick={() => onOpenGoalDetail(item.goal, item.milestone?.id ?? null)}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  {Icon ? (
                    <span className="flex size-7 shrink-0 items-center justify-center rounded border bg-muted/40 text-foreground">
                      <Icon aria-hidden className="size-3.5" />
                    </span>
                  ) : (
                    <span className="flex size-7 shrink-0 items-center justify-center text-muted-foreground">
                      <ObjectiveStatusIcon status={item.status} />
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">{item.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {item.kind === 'milestone'
                        ? `Marco · ${item.subtitle}`
                        : item.subtitle
                          ? `Meta · ${item.subtitle}`
                          : 'Meta sem período definido'}
                    </span>
                  </span>
                </span>
                <Badge variant="outline" className="shrink-0 gap-1 text-xs font-normal">
                  <ObjectiveStatusIcon status={item.status} />
                  <span>{goalStatusLabel(item.status)}</span>
                </Badge>
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function formatRoadmapCount(goalsCount: number, milestonesCount: number): string {
  const goalText = goalsCount === 1 ? '1 meta' : `${goalsCount} metas`;
  if (milestonesCount === 0) return goalText;
  const msText = milestonesCount === 1 ? '1 marco' : `${milestonesCount} marcos`;
  return `${goalText} · ${msText}`;
}

/**
 * Goals Roadmap view (B · Editorial) built over `lib/timeline.ts` and `lib/objective-timeline.ts`.
 * Consumes the same `useGoalsTree` data as Checklist with zero duplicated state.
 */
export function GoalTimeline({
  goals,
  today,
  onOpenGoalDetail,
}: {
  goals: GoalTreeNode[];
  today: string;
  onOpenGoalDetail: (goal: GoalTreeNode, milestoneId?: number | null) => void;
}) {
  const [params, setParams] = useSearchParams();
  const scale = parseObjectiveScale(params.get('scale'));
  const period = useMemo(() => goalTimelineWindow(scale, today, goals), [scale, today, goals]);
  const layout = useMemo(() => layoutGoalTimeline(goals, period, today), [goals, period, today]);
  const [toggled, setToggled] = useState<Record<number, boolean>>({});
  const [fullscreen, setFullscreen] = useState(false);

  const frame = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const scrollTo = useTimelineScroll(content, period);

  const grid = GRID[scale];
  const lower = useMemo(() => lowerSegments(scale, period), [scale, period]);
  const todayIndex = dayIndex(period, today);
  const todayColumn = todayIndex >= 0 && todayIndex < period.days ? todayIndex + 1 : null;
  const canFullscreen = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);

  const centred = useRef('');
  useEffect(() => {
    const key = `${scale}:${today}:${layout.groups.length > 0}`;
    if (centred.current === key || layout.groups.length === 0) return;
    centred.current = key;
    scrollTo(today, false);
  }, [scrollTo, scale, today, layout.groups.length]);

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(frame.current && document.fullscreenElement === frame.current));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const setScale = (value: ObjectiveScale) => {
    setParams(
      previous => {
        const next = new URLSearchParams(previous);
        if (value === 'week') next.delete('scale');
        else next.set('scale', value);
        return next;
      },
      { replace: true },
    );
  };

  const toggleFullscreen = () => {
    if (fullscreen) void document.exitFullscreen?.();
    else void frame.current?.requestFullscreen?.();
  };

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <section
        ref={frame}
        aria-label="Roadmap de metas"
        className={cn(
          'flex min-w-0 flex-col overflow-hidden rounded-lg border bg-card',
          fullscreen && 'overflow-y-auto rounded-none border-0',
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5 sm:px-4">
          <span className="text-2xs tabular-nums text-muted-foreground">
            {formatRoadmapCount(layout.datedGoalsCount, layout.datedMilestonesCount)}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              label="Escala do roadmap"
              options={OBJECTIVE_SCALES}
              value={scale}
              onChange={setScale}
            />
            <Button type="button" variant="outline" size="sm" onClick={() => scrollTo(today, true)}>
              Hoje
            </Button>
            {canFullscreen && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                aria-label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
                aria-pressed={fullscreen}
                onClick={toggleFullscreen}
              >
                {fullscreen ? <Minimize2 aria-hidden className="size-4" /> : <Maximize2 aria-hidden className="size-4" />}
              </Button>
            )}
          </div>
        </div>

        {todayColumn !== null && <span className="sr-only">Hoje é {formatLongDate(today)}</span>}

        {layout.groups.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
            <CalendarDays aria-hidden className="size-6 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">Nenhuma meta ou marco com período definido</p>
            <p className="max-w-md text-xs text-muted-foreground">
              Adicione datas de início ou término em uma meta ou marco na lista Sem prazo abaixo para visualizar o
              roadmap.
            </p>
          </div>
        ) : (
          <ScrollArea orientation="horizontal" className="w-full">
            <div
              ref={content}
              className="relative w-max min-w-full pb-2"
              style={{ '--timeline-days': period.days } as CSSProperties}
            >
              <div aria-hidden className={cn('pointer-events-none absolute inset-0 grid', grid)}>
                {lower.map(segment => (
                  <div
                    key={segment.key}
                    style={{ gridColumn: gridColumn(segment), gridRow: 1 }}
                    className="border-l border-muted"
                  />
                ))}
                <div className={cn(goalTimelineSidebarCell, 'row-start-1')} />
              </div>

              <GoalTimelineGridHeader
                scale={scale}
                grid={grid}
                period={period}
                todayColumn={todayColumn}
              />

              <div role="list" aria-label="Metas e marcos na linha do tempo">
                {layout.groups.map(group => (
                  <div key={group.goal.id} role="listitem">
                    <GoalTimelineGroup
                      group={group}
                      scale={scale}
                      grid={grid}
                      days={period.days}
                      open={toggled[group.goal.id] ?? true}
                      onOpenChange={nextOpen =>
                        setToggled(prev => ({ ...prev, [group.goal.id]: nextOpen }))
                      }
                      onOpenGoalDetail={onOpenGoalDetail}
                    />
                  </div>
                ))}
              </div>

              {todayColumn !== null && (
                <div aria-hidden className={cn('pointer-events-none absolute inset-0 grid', grid)}>
                  <div
                    data-timeline-today
                    className="bg-now/10"
                    style={{ gridColumn: gridColumn({ column: todayColumn, span: 1 }), gridRow: 1 }}
                  />
                </div>
              )}
            </div>
          </ScrollArea>
        )}
      </section>

      <GoalTimelineUndatedList
        items={layout.undated}
        hasDatedItems={layout.groups.length > 0}
        onOpenGoalDetail={onOpenGoalDetail}
      />
    </div>
  );
}
