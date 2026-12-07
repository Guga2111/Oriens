import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router';
import { Maximize2, Minimize2 } from 'lucide-react';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { GoalTimelineGroup, goalTimelineSidebarCell } from '@/components/goals/GoalTimelineGroup';
import { ObjectiveStatusIcon } from '@/components/projects/ObjectiveProperties';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { useTimelineScroll } from '@/hooks/useTimelineScroll';
import { formatLongDate } from '@/lib/date';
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
        className={cn(goalTimelineSidebarCell, 'row-span-2 justify-between gap-3 px-4 text-sm')}
      >
        <span>Metas e marcos</span>
        <span className="hidden sm:inline">Duração</span>
      </div>
      {upper.map(segment => (
        <div
          key={segment.key}
          style={{ gridColumn: gridColumn(segment) }}
          className="row-start-1 flex min-w-0 items-center justify-between gap-2 px-2"
        >
          {segment.aside && <span className="order-last shrink-0 text-2xs">{segment.aside}</span>}
          <span className="sticky left-objective-timeline-sidebar truncate bg-card pr-2 text-sm capitalize text-foreground">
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

function GoalTimelineUndatedSection({
  items,
  grid,
  onOpenGoalDetail,
}: {
  items: GoalTimelineUndatedItem[];
  grid: string;
  onOpenGoalDetail: (goal: GoalTreeNode, milestoneId?: number | null) => void;
}) {
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="roadmap-undated-heading" className="border-t">
      <h2
        id="roadmap-undated-heading"
        className="sticky left-0 w-fit px-4 py-2 text-xs font-medium text-muted-foreground"
      >
        Sem prazo ({items.length})
      </h2>
      <ul aria-label="Metas e marcos sem prazo">
        {items.map(item => (
          <li key={item.key} className={cn('group/row relative grid h-11 hover:bg-accent/50', grid)}>
            <div className={cn(goalTimelineSidebarCell, 'px-4')}>
              <Button
                type="button"
                variant={null}
                size={null}
                onClick={() => onOpenGoalDetail(item.goal, item.milestone?.id ?? null)}
                className="size-full min-w-0 justify-between gap-2 rounded-none px-0 text-left text-sm font-normal text-foreground group-hover/row:bg-accent/50"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <ObjectiveStatusIcon status={item.status} />
                  <span className="truncate">{item.title}</span>
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">—</span>
              </Button>
            </div>
          </li>
        ))}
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
 * Fills the full page content area via `[data-fill-page]` matching `ObjectiveTimeline`.
 */
export function GoalTimeline({
  goals,
  allGoalsCount,
  isFilteredGoal = false,
  today,
  onClearGoalFilter,
  onOpenGoalDetail,
}: {
  goals: GoalTreeNode[];
  allGoalsCount?: number;
  isFilteredGoal?: boolean;
  today: string;
  onClearGoalFilter?: () => void;
  onOpenGoalDetail: (goal: GoalTreeNode, milestoneId?: number | null) => void;
}) {
  const [params, setParams] = useSearchParams();
  const scale = parseObjectiveScale(params.get('scale') ?? 'month');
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
        if (value === 'month') next.delete('scale');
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
    <section
      ref={frame}
      data-fill-page
      aria-label="Roadmap de metas"
      className={cn('flex min-w-0 flex-col bg-card', fullscreen && 'overflow-y-auto')}
    >
      {isFilteredGoal && onClearGoalFilter && (
        <div className="flex items-center justify-between gap-2 border-b bg-muted/20 px-page py-1.5 text-xs md:px-6">
          <span className="text-muted-foreground">Filtrando por 1 meta</span>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs font-medium max-md:min-h-0 max-md:min-w-0"
            onClick={onClearGoalFilter}
          >
            Ver todas as metas ({allGoalsCount ?? goals.length})
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 border-b px-page py-2 md:px-6">
        <span className="text-2xs tabular-nums text-muted-foreground">
          {formatRoadmapCount(layout.datedGoalsCount, layout.datedMilestonesCount)}
        </span>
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
            className="size-7"
            aria-label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
            aria-pressed={fullscreen}
            onClick={toggleFullscreen}
          >
            {fullscreen ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
          </Button>
        )}
      </div>

      {todayColumn !== null && <span className="sr-only">Hoje é {formatLongDate(today)}</span>}

      <ScrollArea
        orientation="horizontal"
        className="w-full flex-1 [&_[data-radix-scroll-area-viewport]>div]:!flex [&_[data-radix-scroll-area-viewport]>div]:min-h-full [&_[data-radix-scroll-area-viewport]>div]:flex-col"
      >
        <div
          ref={content}
          className="relative w-max min-w-full flex-1 pb-2"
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

          {layout.groups.length === 0 ? (
            <div className="sticky left-0 w-fit px-6 py-8 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">Nenhuma meta ou marco com período definido</p>
              <p className="mt-1 text-xs">
                Defina datas de início ou término nos detalhes para exibir a barra na linha do tempo.
              </p>
            </div>
          ) : (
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
          )}

          <GoalTimelineUndatedSection
            items={layout.undated}
            grid={grid}
            onOpenGoalDetail={onOpenGoalDetail}
          />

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
    </section>
  );
}
