import { useId, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { ConsumptionStatusIcon } from '@/components/entertainment/EntryStatus';
import { MEDIA_TYPE_ICON } from '@/components/entertainment/mediaTypeIcons';
import { Button } from '@/components/ui/button';
import { WorkSelect } from '@/components/common/WorkSelect';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { useCollections } from '@/hooks/useEntertainmentCollections';
import { MEDIA_TYPES, MEDIA_TYPE_LABEL, formatMinutes, statusLabel } from '@/lib/entertainment';
import {
  PICK_DURATION, PICK_GENRES_SHOWN, PICK_RATING, PICK_STATUSES, PICK_YEAR_MIN, decimal, morePickFilterCount, toggled,
  type PickFilters as Filters,
} from '@/lib/entertainment-pick';
import { cn } from '@/lib/utils';
import type { PickPool } from '@/types/entertainment';

/** The 32px chip of the draw filters, on the outline Button. */
const CHIP = 'h-8 gap-1.5 rounded-md border-border bg-transparent px-2.5 text-[0.8125rem] font-normal leading-none text-foreground transition-colors duration-150 active:scale-100 hover:bg-muted/60 hover:text-foreground max-md:min-h-0 max-md:min-w-0 [&_svg]:size-3.5';

/**
 * A chip that toggles one option, with how many entries that option alone leaves. Pressed, a check replaces the icon;
 * an option that leaves none is quieter, with a dashed border.
 */
function FilterChip({ label, count, pressed, icon, onToggle }: {
  label: string; count: number | undefined; pressed: boolean; icon?: ReactNode; onToggle: () => void;
}) {
  const none = count === 0 && !pressed;
  return (
    <Button type="button" variant="outline" aria-pressed={pressed} onClick={onToggle}
      aria-label={count == null ? label : `${label}, ${count} ${count === 1 ? 'item' : 'itens'}`}
      className={cn('group/chip', CHIP, 'aria-pressed:border-primary/50 aria-pressed:bg-primary/10',
        none && 'border-dashed text-muted-foreground')}>
      {pressed ? <Check aria-hidden className="text-primary" /> : icon}
      <span>{label}</span>
      {count != null && (
        <span aria-hidden className="min-w-[1.125rem] rounded-full bg-muted px-1 text-center text-[0.6875rem] leading-[1.125rem] tabular-nums text-muted-foreground group-aria-pressed/chip:bg-primary/15 group-aria-pressed/chip:text-primary">
          {count}
        </span>
      )}
    </Button>
  );
}

function Group({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={id} className="text-sm font-medium">{title}</h3>
        {extra}
      </div>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-1.5">{children}</div>
    </section>
  );
}

const Hint = ({ children }: { children: ReactNode }) => <span className="text-xs text-muted-foreground">{children}</span>;

function SliderField({ label, shown, children, bounds }: { label: string; shown: string; children: ReactNode; bounds?: [string, string] }) {
  return (
    <div className="flex flex-col">
      <div className="mb-3 flex items-baseline justify-between gap-2 text-sm">
        <span>{label}</span><span className="text-xs tabular-nums text-muted-foreground">{shown}</span>
      </div>
      {children}
      {bounds && (
        <div className="mt-1.5 flex justify-between text-xs tabular-nums text-muted-foreground"><span>{bounds[0]}</span><span>{bounds[1]}</span></div>
      )}
    </div>
  );
}

type PanelProps = {
  filters: Filters;
  pool: PickPool | undefined;
  yearMax: number;
  genresAll: boolean;
  moreOpen: boolean;
  onChange: (change: Partial<Filters>) => void;
  onGenresAll: (all: boolean) => void;
  onMoreOpen: (open: boolean) => void;
};

/**
 * The draw's filters: chips that toggle, each with what it leaves; the duration limit behind a switch; rating, years,
 * platform and collection under “Mais filtros”, open while one of them is set. Every change applies at once.
 */
export function PickFilterPanel(props: PanelProps) {
  const { filters, pool, onChange } = props;
  return (
    <>
      <Group title="Tipo" extra={filters.types.length ? undefined : <Hint>Todos</Hint>}>
        {MEDIA_TYPES.map(type => {
          const Icon = MEDIA_TYPE_ICON[type];
          return (
            <FilterChip key={type} label={MEDIA_TYPE_LABEL[type].plural} pressed={filters.types.includes(type)}
              count={pool?.types.find(t => t.type === type)?.count} icon={<Icon aria-hidden className="text-muted-foreground" />}
              onToggle={() => onChange({ types: toggled(filters.types, type) })} />
          );
        })}
      </Group>
      <Group title="Estado">
        {PICK_STATUSES.map(status => (
          <FilterChip key={status} label={statusLabel(status)} pressed={filters.statuses.includes(status)}
            count={pool?.statuses.find(s => s.status === status)?.count}
            icon={<ConsumptionStatusIcon status={status} />}
            onToggle={() => onChange({ statuses: toggled(filters.statuses, status) })} />
        ))}
      </Group>
      <GenreGroup {...props} />
      <DurationSection filters={filters} onChange={onChange} />
      <MoreFilters {...props} />
    </>
  );
}

/** The genres of the list: the chosen ones first, then up to eight, with “Mais N” for the rest. */
function GenreGroup({ filters, pool, genresAll, onChange, onGenresAll }: PanelProps) {
  const genres = [...new Set([...(pool?.genres.map(g => g.value) ?? []), ...filters.genres])];
  const shown = genresAll ? genres
    : [...filters.genres, ...genres.filter(g => !filters.genres.includes(g))].slice(0, Math.max(PICK_GENRES_SHOWN, filters.genres.length));
  const hidden = genres.length - shown.length;
  const chosen = filters.genres.length;
  return (
    <Group title="Gêneros" extra={<Hint>{chosen ? `${chosen} ${chosen === 1 ? 'escolhido' : 'escolhidos'}` : 'Todos'}</Hint>}>
      {shown.map(genre => (
        <FilterChip key={genre} label={genre} pressed={filters.genres.includes(genre)}
          count={pool ? pool.genres.find(g => g.value === genre)?.count ?? 0 : undefined}
          onToggle={() => onChange({ genres: toggled(filters.genres, genre) })} />
      ))}
      {pool && genres.length === 0 && <Hint>Os gêneros aparecem quando a sua lista tiver itens.</Hint>}
      {genres.length > PICK_GENRES_SHOWN && (hidden > 0 || genresAll) && (
        <Button type="button" variant="outline" aria-expanded={genresAll} onClick={() => onGenresAll(!genresAll)}
          className={cn(CHIP, 'border-dashed text-muted-foreground')}>
          {genresAll ? 'Mostrar menos' : `Mais ${hidden}`}
        </Button>
      )}
    </Group>
  );
}

function DurationSection({ filters, onChange }: Pick<PanelProps, 'filters' | 'onChange'>) {
  const id = useId();
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={id} className="flex cursor-pointer flex-col gap-0.5 font-normal leading-normal">
          <span className="text-sm font-medium">Limitar a duração</span>
          <Hint>{filters.durationOn
            ? 'Séries e animes usam o próximo episódio. Jogos e livros ficam de fora.'
            : 'Jogos e livros entram sem duração estimada.'}</Hint>
        </Label>
        <Switch id={id} size="sm" checked={filters.durationOn} onCheckedChange={durationOn => onChange({ durationOn })} />
      </div>
      {filters.durationOn && (
        <div className="pt-1">
          <SliderField label="Duração máxima" shown={`até ${formatMinutes(filters.maxMinutes)}`}>
            <Slider min={PICK_DURATION.min} max={PICK_DURATION.max} step={PICK_DURATION.step} value={[filters.maxMinutes]}
              thumbLabels={['Duração máxima']} onValueChange={([maxMinutes]) => onChange({ maxMinutes })} />
          </SliderField>
        </div>
      )}
    </section>
  );
}

const ALL_COLLECTIONS = 'all';

/** One of the account's collections, read from the shared cache; a collection that no longer exists reads as all. */
function CollectionField({ value, onChange }: { value: number | null; onChange: (collection: number | null) => void }) {
  const id = useId();
  const collections = useCollections().data ?? [];
  const known = collections.some(collection => collection.id === value);
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Coleção</Label>
      <WorkSelect id={id} label="Coleção" value={known ? String(value) : ALL_COLLECTIONS}
        onChange={next => onChange(next === ALL_COLLECTIONS ? null : Number(next))}
        options={[{ value: ALL_COLLECTIONS, label: 'Todas as coleções' }, ...collections.map(c => ({ value: String(c.id), label: c.name }))]} />
    </div>
  );
}

/** Rating, years, the platform while games are chosen, and the collection. */
function MoreFilters({ filters, pool, yearMax, moreOpen, onChange, onMoreOpen }: PanelProps) {
  const more = morePickFilterCount(filters, yearMax);
  return (
    <Collapsible open={moreOpen} onOpenChange={onMoreOpen} asChild>
      <section className="flex flex-col gap-4 border-t pt-4">
        <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-md text-left text-sm font-medium">
          <ChevronDown aria-hidden className={cn('size-4 text-muted-foreground transition-transform duration-150 ease-out', !moreOpen && '-rotate-90')} />
          <span>Mais filtros</span>
          {more > 0 && (
            <span className="min-w-[1.125rem] rounded-full bg-primary px-[0.3125rem] text-center text-[0.6875rem] leading-[1.125rem] text-primary-foreground">
              {more}<span className="sr-only"> ativos</span>
            </span>
          )}
          <span className="ml-auto text-xs font-normal text-muted-foreground">Nota, ano, plataforma, coleção</span>
        </CollapsibleTrigger>
        <CollapsibleContent className="flex flex-col gap-5">
          <SliderField label="Nota externa mínima" shown={filters.minRating ? `a partir de ${decimal(filters.minRating)}` : 'qualquer'}>
            <Slider min={PICK_RATING.min} max={PICK_RATING.max} step={PICK_RATING.step} value={[filters.minRating]}
              thumbLabels={['Nota externa mínima']} onValueChange={([minRating]) => onChange({ minRating })} />
          </SliderField>
          <SliderField label="Ano de lançamento" shown={`${filters.years[0]} a ${filters.years[1]}`}
            bounds={[String(PICK_YEAR_MIN), String(yearMax)]}>
            <Slider min={PICK_YEAR_MIN} max={yearMax} step={1} minStepsBetweenThumbs={0} value={filters.years}
              thumbLabels={['Ano de lançamento, mínimo', 'Ano de lançamento, máximo']}
              onValueChange={next => { if (next.length === 2) onChange({ years: [next[0], next[1]] }); }} />
          </SliderField>
          {filters.types.includes('GAME') && (
            <Group title="Plataforma">
              {(pool?.platforms ?? []).map(({ value, count }) => (
                <FilterChip key={value} label={value} pressed={filters.platforms.includes(value)} count={count}
                  onToggle={() => onChange({ platforms: toggled(filters.platforms, value) })} />
              ))}
              {pool && pool.platforms.length === 0 && <Hint>Nenhum jogo da lista informa plataforma.</Hint>}
            </Group>
          )}
          <CollectionField value={filters.collection} onChange={collection => onChange({ collection })} />
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
}
