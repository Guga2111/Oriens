import { Calendar, CircleCheck, CircleDot, FolderOpen, Heart, History, Layers2, Pin, Star } from 'lucide-react';
import type { HeaderFilterSection } from '@/components/common/HeaderFilterPanel';
import { TaskFilterOptions } from '@/components/tasks/TaskFilterFields';
import {
  ACTIVITY_WINDOWS, DATE_PERIODS, MEDIA_TYPES, MEDIA_TYPE_LABEL, RATING_RANGE, STATUSES, statusLabel,
  type LibraryFilters,
} from '@/lib/entertainment';
import type { ConsumptionStatus, MediaCollection, MediaType } from '@/types/entertainment';
import { ConsumptionStatusIcon } from './EntryStatus';
import { Choice, RatingRange } from './LibraryFilterFields';
import { MEDIA_TYPE_ICON } from './mediaTypeIcons';

type Marks = 'favorite' | 'pinned';
const MARK_ICON = { favorite: Heart, pinned: Pin } as const;

/**
 * The sections of the Filtros panel of Minha lista. With one type chosen, the states take its words
 * (Quero ler, Zerado…); each change applies at once. Coleção lists the account's collections.
 */
export function libraryFilterSections({ filters, collections, onChange }: {
  filters: LibraryFilters; collections: MediaCollection[]; onChange: (update: Partial<LibraryFilters>) => void;
}): HeaderFilterSection[] {
  const oneType = filters.types.length === 1 ? filters.types[0] : null;
  const plural = (type: MediaType) => ({ label: MEDIA_TYPE_LABEL[type].plural });
  const typeLabels = { MOVIE: plural('MOVIE'), SERIES: plural('SERIES'), ANIME: plural('ANIME'), GAME: plural('GAME'), BOOK: plural('BOOK') };
  const state = (status: ConsumptionStatus) => ({ label: statusLabel(status, oneType) });
  const statusLabels = { PLANNED: state('PLANNED'), IN_PROGRESS: state('IN_PROGRESS'), COMPLETED: state('COMPLETED'), DROPPED: state('DROPPED') };
  const marks: Marks[] = (['favorite', 'pinned'] as const).filter(mark => filters[mark]);
  const ratingCount = Number(filters.rating[0] !== RATING_RANGE[0] || filters.rating[1] !== RATING_RANGE[1]);

  return [
    { id: 'type', label: 'Tipo', icon: Layers2, count: filters.types.length,
      fields: <TaskFilterOptions label="Tipo" options={MEDIA_TYPES} labels={typeLabels} selected={filters.types}
        icon={type => { const Icon = MEDIA_TYPE_ICON[type]; return <Icon aria-hidden className="size-4 text-muted-foreground" />; }}
        onChange={types => onChange({ types })} /> },
    { id: 'state', label: 'Estado', icon: CircleDot, count: filters.statuses.length,
      fields: <TaskFilterOptions label="Estado" options={STATUSES} labels={statusLabels} selected={filters.statuses}
        icon={status => <ConsumptionStatusIcon status={status} className="size-4" />}
        onChange={statuses => onChange({ statuses })} /> },
    { id: 'marks', label: 'Marcados', icon: Pin, count: marks.length,
      fields: <TaskFilterOptions label="Marcados" options={['favorite', 'pinned'] as const} selected={marks}
        labels={{ favorite: { label: 'Favoritos' }, pinned: { label: 'Fixados' } }}
        icon={mark => { const Icon = MARK_ICON[mark]; return <Icon aria-hidden className="size-4 text-muted-foreground" />; }}
        onChange={selected => onChange({ favorite: selected.includes('favorite'), pinned: selected.includes('pinned') })} /> },
    { id: 'rating', label: 'Nota pessoal', icon: Star, count: ratingCount,
      fields: <RatingRange value={filters.rating} onChange={rating => onChange({ rating })} /> },
    { id: 'activity', label: 'Atividade recente', icon: History, count: Number(filters.activity !== 'any'),
      fields: <Choice label="Atividade recente" options={ACTIVITY_WINDOWS} value={filters.activity} onChange={activity => onChange({ activity })} /> },
    { id: 'started', label: 'Data de início', icon: Calendar, count: Number(filters.started !== 'any'),
      fields: <Choice label="Data de início" options={DATE_PERIODS} value={filters.started} onChange={started => onChange({ started })} /> },
    { id: 'finished', label: 'Data de conclusão', icon: CircleCheck, count: Number(filters.finished !== 'any'),
      fields: <Choice label="Data de conclusão" options={DATE_PERIODS} value={filters.finished} onChange={finished => onChange({ finished })} /> },
    { id: 'collection', label: 'Coleção', icon: FolderOpen, count: Number(filters.collection != null),
      fields: <Choice label="Coleção" value={filters.collection == null ? 'all' : String(filters.collection)}
        options={[['all', 'Todas as coleções'] as const, ...collections.map(c => [String(c.id), c.name] as const)]}
        onChange={value => onChange({ collection: value === 'all' ? null : Number(value) })} /> },
  ];
}
