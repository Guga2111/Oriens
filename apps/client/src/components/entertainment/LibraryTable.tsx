import { Link } from 'react-router';
import { ExploreList, ExploreTable } from '@/components/all-data/ExploreResults';
import { ExploreSortHead, type ExploreSortColumn, type ExploreSorting } from '@/components/all-data/ExploreSort';
import { Progress } from '@/components/ui/progress';
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { MEDIA_TYPE_LABEL, entryPath, entryProgress, shortDate, type LibrarySort } from '@/lib/entertainment';
import type { LibraryEntry } from '@/types/entertainment';
import { EntryMarks } from './EntryMarks';
import { EntryStatus } from './EntryStatus';
import { MediaCover } from './MediaCover';
import { RatingPopover } from './RatingPopover';
import { StatusMenu } from './StatusMenu';

const COLUMNS: Record<'title' | 'progress' | 'rating' | 'activity', ExploreSortColumn<LibrarySort>> = {
  title: { field: 'TITLE', label: 'Título', firstDirection: 'ASC' },
  progress: { field: 'PROGRESS', label: 'Progresso', firstDirection: 'DESC', className: 'w-48' },
  rating: { field: 'RATING', label: 'Nota', firstDirection: 'DESC', className: 'w-[5.5rem]' },
  activity: { field: 'ACTIVITY', label: 'Última atividade', firstDirection: 'DESC', className: 'w-[9.5rem]' },
};

function Identity({ entry }: { entry: LibraryEntry }) {
  return (
    <div className="flex min-w-0 items-center gap-3 py-1 text-sm">
      <MediaCover item={entry.item} thumbnail className="w-7" />
      <div className="min-w-0">
        <Link to={entryPath(entry)}
          className="block truncate font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">
          {entry.item.title}
        </Link>
        <span className="text-xs text-muted-foreground">
          {MEDIA_TYPE_LABEL[entry.item.type].label}{entry.item.releaseYear ? `, ${entry.item.releaseYear}` : ''}
        </span>
      </div>
    </div>
  );
}

function RowActions({ entry }: { entry: LibraryEntry }) {
  return (
    <EntryMarks entry={entry} collect className="relative z-10 justify-end" />
  );
}

/**
 * Minha lista as the Explorar table: the whole row opens the item, the state is an editable chip, the rating opens its
 * panel and the actions sit at the end. Narrow containers get the list of rows instead.
 */
export function LibraryTable({ entries, sorting }: { entries: LibraryEntry[]; sorting: ExploreSorting<LibrarySort> }) {
  return (
    <div className="[container-type:inline-size]">
      <ExploreTable label="Minha lista">
        <TableHeader>
          <TableRow>
            <ExploreSortHead column={COLUMNS.title} sorting={sorting} />
            <TableHead scope="col" className="w-[11.5rem]">Estado</TableHead>
            <ExploreSortHead column={COLUMNS.progress} sorting={sorting} />
            <ExploreSortHead column={COLUMNS.rating} sorting={sorting} />
            <ExploreSortHead column={COLUMNS.activity} sorting={sorting} />
            <TableHead scope="col" className="w-[6.75rem]"><span className="sr-only">Ações</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map(entry => {
            const progress = entryProgress(entry);
            return (
              <TableRow key={entry.id} className="relative">
                <TableCell><Identity entry={entry} /></TableCell>
                <TableCell><StatusMenu entry={entry} /></TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {progress.percent != null && entry.item.type !== 'MOVIE' && (
                      <Progress value={progress.percent} aria-label={progress.label} className="h-1.5 flex-1 bg-muted" />
                    )}
                    <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">{progress.text}</span>
                  </div>
                </TableCell>
                <TableCell className="tabular-nums"><RatingPopover entry={entry} /></TableCell>
                <TableCell className="tabular-nums text-muted-foreground">{shortDate(entry.lastActivityAt)}</TableCell>
                <TableCell><RowActions entry={entry} /></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </ExploreTable>
      <ExploreList label="Minha lista" ordering={null}>
        {entries.map(entry => {
          const progress = entryProgress(entry);
          const rating = entry.rating;
          return (
            <li key={entry.id} className="relative flex flex-col gap-2 p-3 transition-colors duration-[120ms] first:rounded-t-lg last:rounded-b-lg hover:bg-muted/50">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1"><Identity entry={entry} /></div>
                <RowActions entry={entry} />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-muted-foreground">
                <EntryStatus entry={entry} />
                <span>{progress.text}</span>
                {rating != null && <span>Nota {rating}</span>}
                <span>{shortDate(entry.lastActivityAt)}</span>
              </div>
            </li>
          );
        })}
      </ExploreList>
    </div>
  );
}
