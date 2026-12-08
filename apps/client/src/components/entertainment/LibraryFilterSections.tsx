import { useId } from 'react';
import { Calendar, CircleCheck, CircleDot, Heart, History, Layers2, Pin, Star } from 'lucide-react';
import type { HeaderFilterSection } from '@/components/common/HeaderFilterPanel';
import { TaskFilterOptions } from '@/components/tasks/TaskFilterFields';
import { FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Slider } from '@/components/ui/slider';
import {
  ACTIVITY_WINDOWS, DATE_PERIODS, MEDIA_TYPES, MEDIA_TYPE_LABEL, RATING_RANGE, STATUSES, statusLabel,
  type LibraryFilters,
} from '@/lib/entertainment';
import type { ConsumptionStatus, MediaType } from '@/types/entertainment';
import { ConsumptionStatusIcon } from './EntryStatus';
import { MEDIA_TYPE_ICON } from './mediaTypeIcons';

type Marks = 'favorite' | 'pinned';
const MARK_ICON = { favorite: Heart, pinned: Pin } as const;

function Choice<T extends string>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <FieldSet className="gap-1">
      <FieldLegend variant="label" className="sr-only">{label}</FieldLegend>
      <RadioGroup value={value} onValueChange={next => { const option = options.find(([key]) => key === next); if (option) onChange(option[0]); }} className="gap-0.5">
        {options.map(([key, text]) => (
          <FieldLabel key={key} htmlFor={`${id}-${key}`}
            className="min-h-8 w-full cursor-pointer items-center gap-2.5 rounded-md px-2 font-normal hover:bg-accent focus-within:bg-accent max-lg:min-h-11">
            <RadioGroupItem id={`${id}-${key}`} value={key} />{text}
          </FieldLabel>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}

function RatingRange({ value, onChange }: { value: [number, number]; onChange: (value: [number, number]) => void }) {
  const [min, max] = RATING_RANGE;
  return (
    <div className="px-2 pb-1">
      <div className="mb-3 flex items-baseline justify-between gap-2 text-sm">
        <span>Entre</span>
        <span className="text-xs tabular-nums text-muted-foreground">{value[0]} a {value[1]}</span>
      </div>
      <Slider min={min} max={max} step={1} minStepsBetweenThumbs={0} value={value} thumbLabels={['Entre, mínimo', 'Entre, máximo']}
        onValueChange={next => { if (next.length === 2) onChange([next[0], next[1]]); }} />
      <div className="mt-1.5 flex justify-between text-xs tabular-nums text-muted-foreground"><span>{min}</span><span>{max}</span></div>
    </div>
  );
}

/**
 * The sections of the Filtros panel of Minha lista. With one type chosen, the states take its words
 * (Quero ler, Zerado…); each change applies at once.
 */
export function libraryFilterSections({ filters, onChange }: {
  filters: LibraryFilters; onChange: (update: Partial<LibraryFilters>) => void;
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
  ];
}
