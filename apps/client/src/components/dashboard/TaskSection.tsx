import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { TaskRow } from "@/components/dashboard/TaskRow";
import type { Task } from "@/types/task";

interface TaskSectionProps {
  title: string;
  timeRange?: string;
  emptyLabel: string;
  tasks: Task[];
  onUpdateTasks: () => void;
  onEditTask: (task: Task) => void;
  onAddTask?: () => void;
  onOpenTask?: (task: Task) => void;
  isLoading?: boolean;
  /** Optional non-task rows (e.g. habit occurrences) rendered at the top of the section list. */
  leadingItems?: ReactNode;
  /** Count of leading items included in the section counter. */
  extraCount?: number;
  /** Shows independent loading skeletons for leading items while tasks remain visible. */
  leadingSkeleton?: boolean;
}

/**
 * Seção de período da visão dia (SPEC §11.1): cabeçalho em texto, intervalo,
 * contagem à direita e sem ícones coloridos. O título recolhe e expande a lista.
 */
export function TaskSection({
  title,
  timeRange,
  emptyLabel,
  tasks,
  onUpdateTasks,
  onEditTask,
  onAddTask,
  onOpenTask,
  isLoading = false,
  leadingItems,
  extraCount = 0,
  leadingSkeleton = false,
}: TaskSectionProps) {
  const headingId = `period-${title.toLowerCase()}`;
  const totalCount = tasks.length + extraCount;
  const countLabel = extraCount > 0
    ? `${totalCount} ${totalCount === 1 ? 'item' : 'itens'}`
    : `${tasks.length} ${tasks.length === 1 ? 'tarefa' : 'tarefas'}`;

  return (
    <Collapsible defaultOpen asChild>
      <section aria-labelledby={headingId} className="group/section">
        <div className="mb-2 flex items-baseline justify-between gap-3 border-b pb-2">
          <div>
            <h2 id={headingId} className="text-base font-medium">
              <CollapsibleTrigger asChild>
                <Button variant="ghost" className="h-auto justify-start gap-1 p-0 text-base font-medium hover:bg-transparent max-md:min-h-10">
                  <ChevronDown aria-hidden className="text-muted-foreground transition-transform group-data-[state=closed]/section:-rotate-90 motion-reduce:transition-none" />
                  {title}
                </Button>
              </CollapsibleTrigger>
            </h2>
            {timeRange && <p className="pl-5 text-xs text-muted-foreground">{timeRange}</p>}
          </div>
          <p className="shrink-0 whitespace-nowrap text-sm font-medium tabular-nums text-muted-foreground">
            {countLabel}
          </p>
        </div>

        <CollapsibleContent>
          {isLoading ? (
            <div className="flex flex-col gap-3 py-3" aria-hidden>
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <>
              {leadingSkeleton && (
                <div className="flex flex-col gap-2 py-2" aria-label="Carregando hábitos">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              )}
              {totalCount > 0 ? (
                <ul role="list">
                  {leadingItems}
                  {tasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      onUpdate={onUpdateTasks}
                      onEdit={onEditTask}
                      onOpen={onOpenTask}
                    />
                  ))}
                </ul>
              ) : !leadingSkeleton && (
                <div className="flex items-center gap-3 py-3 text-sm text-muted-foreground">
                  <span>{emptyLabel}</span>
                  {onAddTask && <Button variant="ghost" size="sm" className="max-md:h-11" onClick={onAddTask}>
                    Adicionar
                  </Button>}
                </div>
              )}
            </>
          )}
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
}
