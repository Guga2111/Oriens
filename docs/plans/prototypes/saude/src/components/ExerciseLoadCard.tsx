import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { ListPagination } from "@/components/common/ListPagination";
import { useViewportModal } from "./ResponsiveModal";
import { LoadExercisePicker } from "./LoadExercisePicker";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableSortHead } from "@/components/ui/table-sort-head";
import { useFlipList } from "@/hooks/useFlipList";
import { cn } from "@/lib/utils";
import { kgTicks } from "../data/ticks";
import { LOAD_HISTORY, TODAY } from "../data/healthFixtures";

const dateLabel = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" });
const formatKg = (kg: number) => `${kg.toLocaleString("pt-BR")} kg`;
const tick = { fill: "hsl(var(--muted-foreground))", fontSize: 11 };

export function ExerciseLoadCard({ days, framed }: { days: number; framed: boolean }) {
  const [exercise, setExercise] = useState(LOAD_HISTORY[0]);
  const start = Date.parse(TODAY) - (days - 1) * 86400000;
  const sessions = exercise.sessions
    .filter(({ date }) => Date.parse(date) >= start)
    .map((session) => ({
      ...session,
      label: dateLabel.format(Date.parse(session.date)).replace(" de ", " ").replace(".", ""),
    }));
  const latest = sessions[sessions.length - 1];
  const ticks = latest ? kgTicks(sessions.map((session) => session.kg)) : [];
  const change = latest ? latest.kg - sessions[0].kg : 0;

  return (
    <section
      aria-label="Carga por treino"
      className={cn("flex min-w-0 flex-col gap-3", framed && "rounded-lg border border-border bg-card p-4")}
    >
      <h2 className="text-sm font-semibold">Carga por treino</h2>
      <LoadExercisePicker exercise={exercise} onSelect={setExercise} />
      {!latest ? (
        <p className="text-sm text-muted-foreground">Nenhum treino neste período.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <div className="flex items-baseline gap-1.5">
              <strong className="text-2xl font-semibold tracking-tight">{formatKg(latest.kg)}</strong>
              <span className="text-xs text-muted-foreground">
                {exercise.perDumbbell ? "por halter" : "no último treino"}
              </span>
            </div>
            {sessions.length > 1 && (
              <Badge variant={change > 0 ? "positive" : "secondary"}>
                {change === 0 ? "Mesma carga" : `${change > 0 ? "+" : ""}${formatKg(change)}`} desde{" "}
                {sessions[0].label}
              </Badge>
            )}
          </div>
          <div className="min-h-[144px] flex-1 [contain:size]" aria-hidden>
            <ResponsiveContainer width="100%" height="100%" minHeight={132} minWidth={1}>
              <LineChart data={sessions} accessibilityLayer={false} margin={{ top: 10, right: 18, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 4" />
                <YAxis
                  width={38}
                  ticks={ticks}
                  domain={[ticks[0], ticks[ticks.length - 1]]}
                  interval={0}
                  tick={tick}
                  tickFormatter={(v) => v.toLocaleString("pt-BR")}
                  axisLine={false}
                  tickLine={false}
                />
                <XAxis
                  dataKey="label"
                  tick={tick}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={12}
                  interval="preserveStartEnd"
                />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    borderColor: "hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(value: number) => [formatKg(value), exercise.perDumbbell ? "Por halter" : "Carga"]}
                />
                <Line
                  dataKey="kg"
                  stroke="hsl(var(--chart-1))"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "hsl(var(--card))" }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <LoadTable
            key={`${exercise.name}-${days}`}
            name={exercise.name}
            perDumbbell={exercise.perDumbbell}
            sessions={sessions}
          />
        </>
      )}
    </section>
  );
}

const PAGE_SIZE = 6;

function LoadTable({
  name,
  perDumbbell,
  sessions,
}: {
  name: string;
  perDumbbell?: boolean;
  sessions: { date: string; label: string; kg: number; reps: number[] }[];
}) {
  const { isMobile } = useViewportModal();
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<{ key: "date" | "kg"; desc: boolean }>({ key: "date", desc: true });
  const body = useFlipList<HTMLTableSectionElement>(`${sort.key}-${sort.desc}`);
  const totalPages = Math.ceil(sessions.length / PAGE_SIZE);
  // As sessões chegam por data, então cargas iguais mantêm a mais recente antes
  const sorted = [...sessions].reverse().sort((a, b) => {
    const order = sort.key === "kg" ? a.kg - b.kg : a.date.localeCompare(b.date);
    return sort.desc ? -order : order;
  });
  const sortBy = (key: typeof sort.key) => {
    setSort({ key, desc: sort.key === key ? !sort.desc : true });
    setPage(0);
  };
  const directionOf = (key: typeof sort.key) => (sort.key === key ? (sort.desc ? "desc" : "asc") : undefined);

  return (
    <>
      <div className={cn(totalPages > 1 && "min-h-[222px]")}>
        <Table aria-label={`Histórico de ${name}`} className="min-w-0 text-xs tabular-nums">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableSortHead className="h-8 w-24 px-0 pr-4" direction={directionOf("date")} onSort={() => sortBy("date")}>Treino</TableSortHead>
              <TableSortHead className="h-8 w-28 px-0 pr-4" direction={directionOf("kg")} onSort={() => sortBy("kg")}>{perDumbbell ? "Por halter" : "Carga"}</TableSortHead>
              <TableHead className="h-7 px-0 text-right">Reps por série</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody ref={body}>
            {sorted
              .slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
              .map(({ date, label, kg, reps }) => (
                <TableRow key={date} className="hover:bg-transparent">
                  <TableHead scope="row" className="h-auto px-0 py-2 font-normal">
                    {label}
                  </TableHead>
                  <TableCell className="px-0 py-2 font-medium">{formatKg(kg)}</TableCell>
                  <TableCell className="px-0 py-2 text-right">{reps.join(" · ")}</TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>
      {totalPages > 1 && (
        <div className={cn(
          "border-t border-border/60 pt-2 [&_p]:text-xs [&_nav]:ml-auto [&_nav_span]:text-xs [&_button_span]:hidden",
          isMobile && "[&_li>span]:sr-only [&_button]:size-10"
        )}>
          <ListPagination
            resources="treinos"
            pagination={{ page, size: PAGE_SIZE, totalPages, totalElements: sessions.length }}
            onPageChange={setPage}
          />
        </div>
      )}
    </>
  );
}
