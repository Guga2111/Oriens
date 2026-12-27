import { useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface DayCell {
  dateLabel: string;
  monthIndex: number;
  level: 0 | 1 | 2 | 3 | 4;
  workout: string | null;
  volumeKg: number;
}

const NUM_WEEKS = 52;
const WORKOUT_CYCLE = ["Push A", "Pull A", "Pernas A", "Push B", "Pull B", "Pernas B"];
const MONTHS_PT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/**
 * Consistência de treinos no padrão "Contributions / Heatmap" (BoardUI + ActivityCalendar do Oriens),
 * plano sobre o canvas da página (sem card redundante).
 */
export function WorkoutHeatmapCard({ framed = true }: { framed?: boolean }) {
  const [selected, setSelected] = useState<DayCell | null>(null);
  // Roving tabindex: o mapa inteiro é uma parada de Tab (começa no dia mais recente) e as setas andam nele
  const [cursor, setCursor] = useState({ week: NUM_WEEKS - 1, day: 6 });
  const gridRef = useRef<HTMLDivElement>(null);

  const handleGridKeyDown = (e: React.KeyboardEvent) => {
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const move = step[e.key];
    if (!move) return;
    e.preventDefault();
    const week = Math.max(0, Math.min(NUM_WEEKS - 1, cursor.week + move[0]));
    const day = Math.max(0, Math.min(6, cursor.day + move[1]));
    gridRef.current?.querySelector<HTMLElement>(`[data-cell="${week}-${day}"]`)?.focus();
  };

  const { weeks, monthMarkers, trainedTotal, avgPerWeek } = useMemo(() => {
    const out: DayCell[][] = [];
    const base = new Date("2026-12-25T12:00:00");
    const totalDays = NUM_WEEKS * 7;
    const monthsLower = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
    let wIdx = 0;

    for (let w = 0; w < NUM_WEEKS; w++) {
      const col: DayCell[] = [];
      for (let d = 0; d < 7; d++) {
        const offset = totalDays - 1 - (w * 7 + d);
        const dt = new Date(base);
        dt.setDate(base.getDate() - offset);
        const seed = (w * 17 + d * 7 + 5) % 13;
        const deloadWeek = w === 18 || w === 37;
        const trained = deloadWeek
          ? d === 1 || d === 4
          : d === 0 || d === 2 || d === 4 || (d === 5 && seed > 5);
        const level: 0 | 1 | 2 | 3 | 4 = !trained
          ? 0
          : seed >= 10
            ? 4
            : seed >= 7
              ? 3
              : seed >= 4
                ? 2
                : 1;
        const workout = trained ? WORKOUT_CYCLE[wIdx++ % WORKOUT_CYCLE.length] : null;
        col.push({
          dateLabel: `${String(dt.getDate()).padStart(2, "0")} ${monthsLower[dt.getMonth()]}`,
          monthIndex: dt.getMonth(),
          level,
          workout,
          volumeKg: trained ? 7400 + level * 1450 : 0,
        });
      }
      out.push(col);
    }

    const markers: { weekIdx: number; label: string }[] = [];
    let lastMonth = -1;
    out.forEach((col, wi) => {
      const m = col[0].monthIndex;
      if (wi === 0 && out[1] && out[1][0].monthIndex !== m) {
        lastMonth = m;
        return;
      }
      if (m !== lastMonth && (markers.length === 0 || wi - markers[markers.length - 1].weekIdx >= 3)) {
        markers.push({ weekIdx: wi, label: MONTHS_PT[m] });
        lastMonth = m;
      }
    });

    const total = out.flat().filter((c) => c.level > 0).length;
    return {
      weeks: out,
      monthMarkers: markers,
      trainedTotal: total,
      avgPerWeek: (total / NUM_WEEKS).toFixed(1).replace(".", ","),
    };
  }, []);

  return (
    <section
      aria-label="Consistência de treinos (52 semanas)"
      className={cn(
        "flex flex-col gap-3",
        framed && "rounded-lg border border-border bg-card p-4",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Consistência de treinos (52 semanas)</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {selected ? (
              selected.workout ? (
                <>
                  <strong className="text-foreground">{selected.dateLabel}</strong> · {selected.workout} ·{" "}
                  <span className="tabular-nums">{selected.volumeKg.toLocaleString("pt-BR")} kg de volume</span>
                </>
              ) : (
                <>
                  <strong className="text-foreground">{selected.dateLabel}</strong> · Dia de descanso e recuperação
                </>
              )
            ) : (
              <>
                <strong className="tabular-nums text-foreground">{trainedTotal} sessões</strong> no último ano · média
                de <strong className="tabular-nums text-foreground">{avgPerWeek} treinos/sem</strong>
              </>
            )}
          </p>
        </div>
        <Badge variant="secondary" className="tabular-nums">
          {trainedTotal} treinos · 2026
        </Badge>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="flex w-full min-w-[660px] flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <span className="w-6 shrink-0" aria-hidden />
            <div className="relative h-4 flex-1 text-[11px] text-muted-foreground">
              {monthMarkers.map((m) => (
                <span
                  key={`${m.label}-${m.weekIdx}`}
                  className="absolute top-0"
                  style={{ left: `${(m.weekIdx / weeks.length) * 100}%` }}
                >
                  {m.label}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-stretch gap-2">
            <div className="grid w-6 shrink-0 grid-rows-7 gap-[3px] text-[11px] leading-none text-muted-foreground">
              <span className="flex items-center">Seg</span>
              <span aria-hidden />
              <span className="flex items-center">Qua</span>
              <span aria-hidden />
              <span className="flex items-center">Sex</span>
              <span aria-hidden />
              <span className="flex items-center">Dom</span>
            </div>
            <div
              className="grid flex-1 gap-[3px]"
              style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}
              ref={gridRef}
              role="group"
              aria-label="Mapa anual de consistência de treinos. Use as setas para percorrer os dias."
              onKeyDown={handleGridKeyDown}
            >
              {weeks.map((col, wi) => (
                <div key={wi} className="grid grid-rows-7 gap-[3px]">
                  {col.map((cell, di) => (
                    // eslint-disable-next-line no-restricted-syntax -- shadcn-exception: célula de matriz, como no ActivityCalendar
                    <button
                      key={`${wi}-${di}`}
                      type="button"
                      data-cell={`${wi}-${di}`}
                      tabIndex={cursor.week === wi && cursor.day === di ? 0 : -1}
                      onFocus={() => {
                        setCursor({ week: wi, day: di });
                        setSelected(cell);
                      }}
                      onPointerEnter={() => setSelected(cell)}
                      onClick={() => setSelected(cell)}
                      aria-label={`${cell.dateLabel}: ${cell.workout ?? "Descanso"}`}
                      className={cn(
                        "aspect-square w-full rounded-[2.5px] transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        cell.level === 0 && "bg-muted",
                        cell.level === 1 && "bg-primary/25",
                        cell.level === 2 && "bg-primary/50",
                        cell.level === 3 && "bg-primary/75",
                        cell.level === 4 && "bg-primary",
                        selected?.dateLabel === cell.dateLabel && "ring-1 ring-foreground ring-offset-1 ring-offset-card",
                      )}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Passe o cursor, toque ou use as setas para inspecionar um dia</span>
        <span className="inline-flex items-center gap-1.5">
          <span>Descanso</span>
          <span className="size-2.5 rounded-[2px] bg-muted" />
          <span className="size-2.5 rounded-[2px] bg-primary/30" />
          <span className="size-2.5 rounded-[2px] bg-primary/60" />
          <span className="size-2.5 rounded-[2px] bg-primary" />
          <span>Treino intenso / PR</span>
        </span>
      </div>
    </section>
  );
}
