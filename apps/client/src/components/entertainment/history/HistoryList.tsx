import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpDown, BookOpen, Film, Gamepad2, Pencil, Star, Trash2, Tv, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { entryPath } from '@/lib/entertainment';
import { historyDayHeading, historyDays, historyText, isCorrectable } from '@/lib/entertainment-history';
import { productTime } from '@/lib/entertainment-summary';
import type { ConsumptionRecord, HistoryRecord } from '@/types/entertainment';
import { MediaCover } from '../MediaCover';
import { RedateDialog, RemoveRecordDialog } from './HistoryDialogs';

const KIND_ICON: Record<ConsumptionRecord['type'], LucideIcon> = {
  EPISODE: Tv, GAME_SESSION: Gamepad2, READING_SESSION: BookOpen, WATCH: Film, STATUS: ArrowUpDown, RATING: Star,
};

type Open = { kind: 'redate' | 'remove'; row: HistoryRecord } | null;

/** A row's icon button: the tooltip names the action, the accessible name also names the record. */
function RowAction({ icon: Icon, label, record, onClick }: { icon: LucideIcon; label: string; record: string; onClick: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`${label}: ${record}`} onClick={onClick}>
          <Icon aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * The diary by day, newest first: the time it was logged, the cover, the item (a link to its page) and what happened.
 * Progress records offer Editar data and Excluir registro; state and rating records are the cycle's trail.
 */
export function HistoryList({ rows, today }: { rows: HistoryRecord[]; today: string }) {
  const [open, setOpen] = useState<Open>(null);
  return (
    <>
      {historyDays(rows).map(({ day, records }) => {
        const headingId = `historico-${day}`;
        return (
          <section key={day} aria-labelledby={headingId} className="mt-6">
            <h3 id={headingId} className="mb-2 text-sm font-medium text-muted-foreground">{historyDayHeading(day, today)}</h3>
            <ul className="rounded-lg border bg-card">
              {records.map(row => {
                const KindIcon = KIND_ICON[row.record.type];
                const label = `${row.item.title}, ${historyText(row)}`;
                return (
                  <li key={row.record.id}
                    className="relative grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-3 border-b px-3 py-1.5 transition-colors duration-[120ms] first:rounded-t-lg last:rounded-b-lg last:border-b-0 hover:bg-muted/50 md:grid-cols-[3rem_1.75rem_minmax(0,1fr)_auto]">
                    <span className="text-xs tabular-nums text-muted-foreground max-md:hidden">{productTime(row.record.createdAt)}</span>
                    <MediaCover item={row.item} thumbnail className="w-7" />
                    <div className="min-w-0">
                      <Link to={entryPath({ id: row.entryId })}
                        className="block text-sm font-medium [overflow-wrap:anywhere] after:absolute after:inset-0 after:z-[1] after:rounded-[inherit] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
                        {row.item.title}
                      </Link>
                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <KindIcon aria-hidden className="size-3 shrink-0" /><span className="[overflow-wrap:anywhere]">{historyText(row)}</span>
                      </span>
                    </div>
                    <div className="relative z-10 flex justify-end gap-0.5">
                      {isCorrectable(row) && <>
                        <RowAction icon={Pencil} label="Editar data" record={label} onClick={() => setOpen({ kind: 'redate', row })} />
                        <RowAction icon={Trash2} label="Excluir registro" record={label} onClick={() => setOpen({ kind: 'remove', row })} />
                      </>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {open?.kind === 'redate' && <RedateDialog row={open.row} today={today} onClose={() => setOpen(null)} />}
      {open?.kind === 'remove' && <RemoveRecordDialog row={open.row} onClose={() => setOpen(null)} />}
    </>
  );
}
