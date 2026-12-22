import { Calendar, Flag, Gamepad2, Library, Star, Tag, Timer } from 'lucide-react';
import type { HeaderFilterSection } from '@/components/common/HeaderFilterPanel';
import { TaskFilterOptions } from '@/components/tasks/TaskFilterFields';
import {
  AGE_RATING_LABEL, DECADES, DISCOVER_NOTE, DISCOVER_RATING_RANGE, DISCOVER_RATING_STEP, DISCOVER_RUNTIME_RANGE,
  DISCOVER_RUNTIME_STEP, PLATFORM_LABEL, type Decade, type DiscoverFilters,
} from '@/lib/entertainment-discover';
import { MEDIA_TYPES, MEDIA_TYPE_LABEL } from '@/lib/entertainment';
import { ratingSource } from '@/lib/entertainment-item';
import type { DiscoverCapabilities, MediaGenre, MediaType } from '@/types/entertainment';
import { Choice, RangeField } from '../LibraryFilterFields';
import { MEDIA_TYPE_ICON } from '../mediaTypeIcons';

const typeIcon = (type: MediaType) => { const Icon = MEDIA_TYPE_ICON[type]; return <Icon aria-hidden className="size-4 text-muted-foreground" />; };
const tenths = (value: number) => value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const isFull = (value: readonly [number, number], full: readonly [number, number]) => value[0] === full[0] && value[1] === full[1];

/**
 * The sections of the Descobrir panel: Fonte always, then only what the chosen type's source discovers by. Google
 * Books takes one subject, so its genres are a single choice; every change applies at once.
 */
export function discoverFilterSections({ filters, capabilities, onChange }: {
  filters: DiscoverFilters; capabilities: DiscoverCapabilities | null; onChange: (update: Partial<DiscoverFilters>) => void;
}): HeaderFilterSection[] {
  const sections: HeaderFilterSection[] = [{
    id: 'source', label: 'Fonte', icon: Library,
    fields: (
      <>
        <Choice label="Fonte" options={MEDIA_TYPES.map(type => [type, MEDIA_TYPE_LABEL[type].plural] as const)} value={filters.type}
          icon={typeIcon} onChange={type => onChange({ type })} />
        <p className="mx-2 mt-2 text-xs text-muted-foreground">{DISCOVER_NOTE[filters.type]}</p>
      </>
    ),
  }];
  if (!capabilities) return sections;
  const can = capabilities;

  if (can.decades) sections.push({
    id: 'decade', label: 'Lançamento', icon: Calendar, count: Number(filters.decade !== null),
    fields: <Choice<Decade | 'any'> label="Lançamento" options={[['any', 'Qualquer época'], ...DECADES]} value={filters.decade ?? 'any'}
      onChange={decade => onChange({ decade: decade === 'any' ? null : decade })} />,
  });
  if (can.ageRatings.length) sections.push({
    id: 'age', label: 'Classificação', icon: Flag, count: filters.ageRatings.length,
    fields: <TaskFilterOptions label="Classificação indicativa" options={can.ageRatings} selected={filters.ageRatings}
      labels={Object.fromEntries(can.ageRatings.map(rating => [rating, { label: AGE_RATING_LABEL[rating] }])) as Record<typeof can.ageRatings[number], { label: string }>}
      icon={() => null} onChange={ageRatings => onChange({ ageRatings })} />,
  });
  if (can.platforms.length) sections.push({
    id: 'platform', label: 'Plataforma', icon: Gamepad2, count: filters.platforms.length,
    fields: <TaskFilterOptions label="Plataforma" options={can.platforms} selected={filters.platforms}
      labels={Object.fromEntries(can.platforms.map(platform => [platform, { label: PLATFORM_LABEL[platform] }])) as Record<typeof can.platforms[number], { label: string }>}
      icon={() => null} onChange={platforms => onChange({ platforms })} />,
  });
  if (can.genres.length) sections.push({
    id: 'genre', label: 'Gêneros', icon: Tag, count: filters.genres.length,
    fields: can.singleGenre
      ? <Choice<MediaGenre> label="Gêneros" options={can.genres.map(genre => [genre.id, genre.label] as const)} value={filters.genres[0] ?? ('' as MediaGenre)}
        onChange={genre => onChange({ genres: [genre] })} />
      : <TaskFilterOptions label="Gêneros" options={can.genres.map(genre => genre.id)} selected={filters.genres}
        labels={Object.fromEntries(can.genres.map(genre => [genre.id, { label: genre.label }])) as Record<MediaGenre, { label: string }>}
        icon={() => null} onChange={genres => onChange({ genres })} />,
  });
  if (can.rating) sections.push({
    id: 'rating', label: `Nota ${ratingSource(filters.type)}`, icon: Star, count: Number(!isFull(filters.rating, DISCOVER_RATING_RANGE)),
    fields: <RangeField value={filters.rating} scale={DISCOVER_RATING_RANGE} step={DISCOVER_RATING_STEP} format={tenths}
      onChange={rating => onChange({ rating })} />,
  });
  if (can.runtime) sections.push({
    id: 'runtime', label: 'Duração', icon: Timer, count: Number(!isFull(filters.runtime, DISCOVER_RUNTIME_RANGE)),
    fields: <RangeField value={filters.runtime} scale={DISCOVER_RUNTIME_RANGE} step={DISCOVER_RUNTIME_STEP} unit=" min"
      onChange={runtime => onChange({ runtime })} />,
  });
  return sections;
}
