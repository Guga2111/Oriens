import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, Rectangle, Sector, XAxis, YAxis,
  type BarProps, type PieProps,
} from 'recharts';
import { ChevronRight, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import { MEDIA_TYPES } from '@/lib/entertainment';
import { TYPE_COLOR, capitalize, inPeriod, pointLabels, typePlural } from '@/lib/entertainment-summary';
import { cn } from '@/lib/utils';
import type { LibrarySummary, MediaType } from '@/types/entertainment';

/** A titled card of the Resumo: a note or a link at the end of the title row. */
export function SummaryCard({ title, note, action, children }: {
  title: string; note?: string; action?: { label: string; to: string }; children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-lg border bg-card text-card-foreground" aria-label={title}>
      <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-4">
        <h3 className="text-base font-semibold leading-6 tracking-[-0.01em]">{title}</h3>
        {note && <span className="whitespace-nowrap text-xs leading-6 text-muted-foreground">{note}</span>}
        {action && (
          <Button asChild variant="ghost" size="sm" className="-my-1 -mr-2 ml-auto">
            <Link to={action.to}>{action.label}<ChevronRight aria-hidden /></Link>
          </Button>
        )}
      </div>
      <div className="px-4 pb-4">{children}</div>
    </section>
  );
}

function EmptyChart({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('grid min-h-48 place-items-center px-6 text-center text-sm text-muted-foreground', className)}>{children}</p>;
}

const tooltipBox = 'grid min-w-36 gap-1.5 whitespace-nowrap rounded-lg border bg-popover px-2.5 py-2 text-xs text-popover-foreground shadow-lg';

/** Whole ticks from 0 with at most five lines: 2 → 0, 1, 2. */
function integerTicks(max: number) {
  const step = Math.max(1, Math.ceil(Math.max(1, max) / 4));
  const count = Math.floor(Math.max(1, max) / step) + 1;
  return Array.from({ length: count + 1 }, (_, k) => k * step);
}

type TimelineDatum = { short: string; full: string; value: number };

/**
 * One series over the points of the period (line with halo on the active dot, dashed grid, whole ticks and a tooltip
 * with the point's name), with the series and its figure in the legend.
 */
function TimelineChart({ data, series, legend, label }: {
  data: TimelineDatum[]; series: string; legend: string | number; label: string;
}) {
  const ticks = integerTicks(Math.max(...data.map(point => point.value)));
  const every = data.length > 7 ? 3 : 1;
  const shown = data.filter((_, i) => i % every === 0 || i === data.length - 1).map(point => point.short);
  return (
    <figure className="m-0">
      <div role="img" aria-label={label} className="mt-3">
        <ChartContainer config={{ value: { label: series, color: 'hsl(var(--chart-1))' } }} className="aspect-auto h-[13.75rem] w-full">
          <LineChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="hsl(var(--border))" />
            <YAxis ticks={ticks} domain={[0, ticks[ticks.length - 1]]} allowDecimals={false} tickLine={false} axisLine={false} width={32} tickMargin={8} />
            <XAxis dataKey="short" ticks={shown} interval={0} tickLine={false} axisLine={false} tickMargin={8} height={28} />
            <ChartTooltip cursor={{ stroke: 'hsl(var(--muted-foreground) / 0.6)', strokeWidth: 1 }} isAnimationActive={false}
              content={({ active, payload }) => {
                const point = active ? payload?.[0]?.payload as TimelineDatum | undefined : undefined;
                return point ? (
                  <div className={tooltipBox}>
                    <strong className="font-medium">{capitalize(point.full)}</strong>
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <i aria-hidden className="size-2 rounded-full bg-chart-1" />{series}
                      <b className="ml-auto pl-4 font-medium tabular-nums text-foreground">{point.value}</b>
                    </span>
                  </div>
                ) : null;
              }} />
            <Line dataKey="value" type="monotone" stroke="var(--color-value)" strokeWidth={2} dot={false} isAnimationActive={false}
              activeDot={{ r: 4, fill: 'var(--color-value)', stroke: 'hsl(var(--chart-1) / 0.22)', strokeWidth: 10 }} />
          </LineChart>
        </ChartContainer>
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <li className="flex items-center gap-2"><i aria-hidden className="size-2 rounded-full bg-chart-1" />{series}
          <span className="tabular-nums text-muted-foreground">{legend}</span></li>
      </ul>
    </figure>
  );
}

/** Concluídas ao longo do tempo: one point per day, month or year of the period, with the total in the legend. */
export function CompletedChart({ summary }: { summary: LibrarySummary }) {
  const data = summary.timeline.map(point => ({ ...pointLabels(summary.period, point.start), value: point.completed }));
  const total = data.reduce((sum, point) => sum + point.value, 0);
  if (total === 0) return <EmptyChart>Nenhuma obra concluída {inPeriod(summary)}.</EmptyChart>;
  const spoken = data.filter(point => point.value > 0).map(point => `${point.value} em ${point.full}`).join(', ');
  return <TimelineChart data={data} series="Concluídas" legend={total} label={`Concluídas ${inPeriod(summary)}: ${total} no total; ${spoken}.`} />;
}

/** Evolução do backlog: the entries in Quero consumir at the end of each point of the period, with today's in the legend. */
export function BacklogChart({ summary }: { summary: LibrarySummary }) {
  const data = summary.backlogTimeline.map(point => ({ ...pointLabels(summary.period, point.start), value: point.planned }));
  if (data.every(point => point.value === 0)) return <EmptyChart>Nenhum item em Quero consumir {inPeriod(summary)}.</EmptyChart>;
  const now = data[data.length - 1].value;
  const spoken = data.map(point => `${point.full}: ${point.value}`).join(', ');
  return <TimelineChart data={data} series="Quero consumir" legend={`${now} agora`} label={`Itens em Quero consumir ${inPeriod(summary)}: ${now} agora; ${spoken}.`} />;
}

const GENRES_SHOWN = 6;

/** Gêneros mais consumidos: the six genres with most entries consumed in the period, as bars against the largest. */
export function GenresChart({ summary }: { summary: LibrarySummary }) {
  const rows = summary.genres.slice(0, GENRES_SHOWN);
  if (!rows.length) return <EmptyChart>Nenhuma obra consumida {inPeriod(summary)}.</EmptyChart>;
  const top = Math.max(...rows.map(row => row.entries));
  return (
    <ul aria-label={`Gêneros mais consumidos ${inPeriod(summary)}, em obras`} className="flex flex-col gap-2.5">
      {rows.map(row => (
        <li key={row.genre} className="grid grid-cols-[7.5rem_minmax(0,1fr)_2.5rem] items-center gap-2.5 text-sm">
          <span className="truncate">{row.label}</span>
          <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
            <span className="block h-full bg-chart-1" style={{ width: `${(row.entries / top) * 100}%` }} />
          </span>
          <span className="text-right tabular-nums text-muted-foreground">
            {row.entries}<span className="sr-only"> {row.entries === 1 ? 'obra' : 'obras'}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Por tipo de mídia: a ring with the total in the middle; pointing at a slice or its row brings it out. */
export function TypeChart({ summary }: { summary: LibrarySummary }) {
  const [active, setActive] = useState<MediaType | null>(null);
  const rows = MEDIA_TYPES.map(type => ({ type, label: typePlural(type), value: summary.completedByType.find(t => t.type === type)?.count ?? 0 }))
    .filter(row => row.value > 0);
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  if (total === 0) return <EmptyChart>Nenhuma obra concluída {inPeriod(summary)}.</EmptyChart>;
  const shown = rows.find(row => row.type === active);
  const activeIndex = shown ? rows.indexOf(shown) : undefined;
  const offset: PieProps['activeShape'] = (props: React.ComponentProps<typeof Sector> & { midAngle?: number }) => {
    const angle = (-(props.midAngle ?? 0) * Math.PI) / 180;
    return <Sector {...props} cx={(props.cx ?? 0) + Math.cos(angle) * 7} cy={(props.cy ?? 0) + Math.sin(angle) * 7} />;
  };
  return (
    <div role="group" aria-label={`Concluídas por tipo de mídia: ${rows.map(row => `${row.label} ${row.value}`).join(', ')}`}
      className="flex items-center justify-center gap-8 py-2 max-md:flex-col max-md:gap-4"
      onMouseLeave={() => setActive(null)}>
      <div className="relative aspect-square w-[12.5rem] shrink-0" aria-hidden>
        <ChartContainer config={{}} className="aspect-square size-full">
          <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
            <Pie data={rows} dataKey="value" nameKey="label" innerRadius={52} outerRadius={80} startAngle={90} endAngle={-270}
              stroke="hsl(var(--card))" strokeWidth={1} isAnimationActive={false} rootTabIndex={-1} activeIndex={activeIndex} activeShape={offset}
              onMouseEnter={(_, index) => setActive(rows[index].type)}>
              {rows.map(row => (
                <Cell key={row.type} fill={TYPE_COLOR[row.type]}
                  className={cn('transition-opacity duration-150 motion-reduce:transition-none', shown && shown !== row ? 'opacity-35' : '')} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="flex flex-col items-center gap-1 text-center">
            <strong className="text-[1.75rem] font-semibold leading-none tabular-nums">{shown ? shown.value : total}</strong>
            <span className="max-w-24 text-xs text-muted-foreground">{shown ? shown.label : 'Concluídas'}</span>
          </span>
        </div>
      </div>
      <div className="min-w-44 max-md:w-full">
        <p className="mb-2 ml-2 text-sm font-medium">Tipo de mídia</p>
        <ul className="grid gap-0.5">
          {rows.map(row => (
            <li key={row.type} onMouseEnter={() => setActive(row.type)}
              className={cn('flex h-8 items-center gap-2.5 rounded-md px-2 text-sm transition-colors duration-150 motion-reduce:transition-none',
                shown && (shown === row ? 'bg-muted text-foreground' : 'text-muted-foreground'))}>
              <i aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: TYPE_COLOR[row.type] }} />
              <span>{row.label}</span>
              <span className={cn('ml-auto tabular-nums', shown === row ? 'text-foreground' : 'text-muted-foreground')}>{row.value}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

type RatingRow = { rating: string } & Partial<Record<MediaType, number>>;

/** Suas notas: the ratings 1–10 of the cycles completed in the period, stacked by type, with the average below. */
export function RatingsChart({ summary }: { summary: LibrarySummary }) {
  const types = MEDIA_TYPES.filter(type => summary.ratings.some(r => r.type === type));
  const data: RatingRow[] = Array.from({ length: 10 }, (_, i) => {
    const row: RatingRow = { rating: String(i + 1) };
    summary.ratings.filter(r => r.rating === i + 1).forEach(r => { row[r.type] = r.count; });
    return row;
  });
  const totals = data.map(row => types.reduce((sum, type) => sum + (row[type] ?? 0), 0));
  const rated = totals.reduce((sum, n) => sum + n, 0);
  if (rated === 0) return <EmptyChart>Nenhuma nota dada às obras concluídas {inPeriod(summary)}.</EmptyChart>;
  const top = Math.max(1, ...totals) * 1.15;
  const average = summary.indicators.averageRating;
  /** Rounded 4 px corners only at the ends of each stack. */
  const shape = (type: MediaType): BarProps['shape'] => (props: React.ComponentProps<typeof Rectangle> & { payload?: RatingRow }) => {
    const present = types.filter(t => (props.payload?.[t] ?? 0) > 0);
    const bottom = present[0] === type ? 4 : 0;
    const up = present[present.length - 1] === type ? 4 : 0;
    return <Rectangle {...props} radius={[up, up, bottom, bottom]} />;
  };
  return (
    <figure className="m-0">
      <div role="img" className="mt-3"
        aria-label={`Notas de 1 a 10 por tipo de mídia: ${data.map((row, i) => `nota ${row.rating}: ${totals[i]}`).join(', ')}`}>
        <ChartContainer config={Object.fromEntries(types.map(type => [type, { label: typePlural(type), color: TYPE_COLOR[type] }]))}
          className="aspect-auto h-[13.375rem] w-full">
          <BarChart data={data} margin={{ top: 0, right: 0, bottom: 0, left: 0 }} barCategoryGap={4}>
            <CartesianGrid vertical={false} stroke="hsl(var(--border) / 0.5)" />
            <YAxis hide domain={[0, top]} ticks={[0, top * 0.25, top * 0.5, top * 0.75, top]} />
            <XAxis dataKey="rating" tickLine={false} axisLine={{ stroke: 'hsl(var(--border) / 0.5)' }} tickMargin={10} height={30} />
            <ChartTooltip cursor={{ fill: 'hsl(var(--muted) / 0.6)', radius: 4 }} isAnimationActive={false}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0].payload as RatingRow;
                const present = types.filter(type => (row[type] ?? 0) > 0);
                if (!present.length) return null;
                return (
                  <div className={tooltipBox}>
                    <strong className="font-medium">Nota {label}</strong>
                    {present.map(type => (
                      <span key={type} className="flex items-center gap-2 text-muted-foreground">
                        <i aria-hidden className="size-2.5 rounded-[2px]" style={{ background: TYPE_COLOR[type] }} />{typePlural(type)}
                        <b className="ml-auto pl-4 font-medium tabular-nums text-foreground">{row[type]}</b>
                      </span>
                    ))}
                    <span className="flex items-center gap-2 border-t pt-1.5">Total
                      <b className="ml-auto pl-4 font-medium tabular-nums">{present.reduce((sum, type) => sum + (row[type] ?? 0), 0)}</b>
                    </span>
                  </div>
                );
              }} />
            {types.map(type => (
              <Bar key={type} dataKey={type} stackId="ratings" fill={TYPE_COLOR[type]} isAnimationActive={false} shape={shape(type)} />
            ))}
          </BarChart>
        </ChartContainer>
      </div>
      <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs">
        {types.map(type => (
          <li key={type} className="flex items-center gap-1.5">
            <i aria-hidden className="size-2 rounded-[2px]" style={{ background: TYPE_COLOR[type] }} />{typePlural(type)}
          </li>
        ))}
      </ul>
      <figcaption className="mt-4 grid gap-2 text-sm leading-none">
        <span className="flex items-center gap-2 font-medium">
          Nota média {average == null ? '—' : average.toFixed(1).replace('.', ',')}<Star aria-hidden className="size-4" />
        </span>
        <span className="text-muted-foreground">{rated} {rated === 1 ? 'item concluído' : 'itens concluídos'} {inPeriod(summary)} com nota</span>
      </figcaption>
    </figure>
  );
}
