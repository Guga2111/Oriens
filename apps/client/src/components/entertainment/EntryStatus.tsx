import { Hourglass } from 'lucide-react';
import { StatusIcon } from '@/components/tasks/StatusIcon';
import { entryStatusLabel } from '@/lib/entertainment';
import { cn } from '@/lib/utils';
import type { ConsumptionStatus, LibraryEntry } from '@/types/entertainment';

const TASK_STATE = { PLANNED: 'PENDING', IN_PROGRESS: 'ON_DOING', COMPLETED: 'CONCLUDED', DROPPED: 'CANCELLED' } as const;

/** The state icons of the app: open circle, amber ring, filled green check and filled red cross. */
export function ConsumptionStatusIcon({ status, className }: { status: ConsumptionStatus; className?: string }) {
  return <StatusIcon status={TASK_STATE[status]} className={cn('size-3.5', className)} />;
}

/** Icon and words of the entry's state; Aguardando lançamento takes an hourglass. */
export function EntryStatus({ entry, className }: { entry: LibraryEntry; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-xs', className)}>
      {entry.awaitingRelease
        ? <Hourglass aria-hidden className="size-3.5 shrink-0 text-now" />
        : <ConsumptionStatusIcon status={entry.status} />}
      <span className="min-w-0 truncate">{entryStatusLabel(entry)}</span>
    </span>
  );
}
