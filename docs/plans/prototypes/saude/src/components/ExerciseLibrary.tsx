import { useEffect, useRef, useState } from "react";
import { ListFilter, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { TableSortHead } from "@/components/ui/table-sort-head";
import { SlidingIndicator } from "@/components/ui/sliding-indicator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useFlipList } from "@/hooks/useFlipList";
import { cn } from "@/lib/utils";
import { bodyBack } from "../anatomy/bodyBack";
import { bodyFront } from "../anatomy/bodyFront";
import { SLUG_TO_MUSCLE } from "../anatomy/MusclePair";
import { INITIAL_MUSCLES, type ExerciseItem, type MuscleId } from "../data/healthFixtures";
import { ExercisePhoto } from "./ExercisePhoto";
import { ButtonSurface } from "./ButtonSurface";

const MUSCLES = Object.values(INITIAL_MUSCLES);
const ALL = "ALL";
const SIDES = [
  { id: "front", parts: bodyFront, viewBox: "40 70 644 1310" },
  { id: "back", parts: bodyBack, viewBox: "764 70 644 1310" },
];

const normalize = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Busca sem acento por nome, músculo ou equipamento */
function matches(ex: ExerciseItem, query: string) {
  const text = normalize(`${ex.name} ${INITIAL_MUSCLES[ex.primary].name} ${ex.equip}`);
  return normalize(query.trim()).split(/\s+/).every((term) => text.includes(term));
}

const works = (ex: ExerciseItem, muscle: MuscleId) => ex.primary === muscle || ex.secondary.includes(muscle);
const bestSet = (ex: ExerciseItem) => (ex.rm1 > 0 ? ex.pr : "—");

interface MuscleSelection {
  muscle: MuscleId | null;
  onMuscle: (muscle: MuscleId | null) => void;
}

/** Atalho de ponteiro: teclado e leitor de tela escolhem o músculo no controle ao lado */
function BodyFigures({ muscle, onMuscle, className }: MuscleSelection & { className: string }) {
  const [hovered, setHovered] = useState<MuscleId | null>(null);
  const fillOf = (id?: MuscleId) => {
    if (!id) return "fill-muted-foreground/20";
    if (id === muscle) return "fill-primary";
    return id === hovered ? "fill-primary/50" : "fill-muted-foreground/40";
  };
  return (
    <div className="flex justify-center gap-6" aria-hidden>
      {SIDES.map((side) => (
        <svg key={side.id} viewBox={side.viewBox} className={cn("w-auto select-none overflow-visible", className)}>
          {side.parts.map((part, i) => {
            const id = part.slug ? SLUG_TO_MUSCLE[part.slug] : undefined;
            const paths = [...(part.path?.common ?? []), ...(part.path?.left ?? []), ...(part.path?.right ?? [])];
            return (
              <g
                key={i}
                data-muscle={id}
                strokeWidth={4}
                className={cn("stroke-card transition-colors", fillOf(id), id && "cursor-pointer")}
                onClick={() => id && onMuscle(id === muscle ? null : id)}
                onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(id ?? null)}
                onPointerLeave={() => setHovered(null)}
              >
                {paths.map((d, p) => (
                  <path key={p} d={d} />
                ))}
              </g>
            );
          })}
        </svg>
      ))}
    </div>
  );
}

/** Uma linha rolável até as bordas do cartão */
function MuscleChips({ muscle, onMuscle }: MuscleSelection) {
  const row = useRef<HTMLDivElement>(null);
  // O músculo pode ter sido escolhido no corpo: centraliza o chip dele
  useEffect(() => {
    const chip = row.current?.querySelector<HTMLElement>('[data-state="on"]');
    if (row.current && chip) row.current.scrollTo({ left: chip.offsetLeft - (row.current.clientWidth - chip.offsetWidth) / 2, behavior: "smooth" });
  }, [muscle]);

  return (
    <ToggleGroup
      ref={row}
      type="single"
      value={muscle ?? ALL}
      onValueChange={(next) => onMuscle(!next || next === ALL ? null : (next as MuscleId))}
      aria-label="Filtrar por músculo"
      className="relative -mx-4 justify-start gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <SlidingIndicator className="rounded-lg bg-secondary" />
      {[{ id: ALL, name: "Todos" }, ...MUSCLES].map((m) => (
        <ToggleGroupItem
          key={m.id}
          value={m.id}
          className="h-10 shrink-0 font-normal hover:text-foreground focus-visible:ring-inset focus-visible:ring-offset-0 data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:hover:bg-secondary data-[state=on]:hover:text-foreground"
        >
          {m.name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

function MuscleFilter({ muscle, onMuscle, exercises, isMobile }: MuscleSelection & { exercises: ExerciseItem[]; isMobile: boolean }) {
  if (isMobile) {
    return (
      <Card className="flex flex-col gap-4 overflow-hidden p-4">
        <BodyFigures muscle={muscle} onMuscle={onMuscle} className="h-52" />
        <MuscleChips muscle={muscle} onMuscle={onMuscle} />
      </Card>
    );
  }
  return (
    <Card className="sticky top-0 flex w-80 shrink-0 flex-col gap-4 p-4">
      <div className="flex h-7 items-center justify-between">
        <h2 className="text-sm font-semibold">Músculos</h2>
        {muscle && (
          <Button type="button" variant="ghost" size="sm" className="-mr-2.5 text-muted-foreground" onClick={() => onMuscle(null)}>
            <RotateCcw aria-hidden />
            Limpar
          </Button>
        )}
      </div>
      <BodyFigures muscle={muscle} onMuscle={onMuscle} className="h-64" />
      <ToggleGroup
        type="single"
        size="sm"
        value={muscle ?? ""}
        onValueChange={(next) => onMuscle((next || null) as MuscleId | null)}
        aria-label="Filtrar por músculo"
        className="grid grid-cols-2 gap-1"
      >
        {MUSCLES.map((m) => (
          <ToggleGroupItem
            key={m.id}
            value={m.id}
            className="justify-between px-2 font-normal hover:text-foreground data-[state=on]:bg-muted data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:hover:bg-muted data-[state=on]:hover:text-foreground"
          >
            {m.name}
            <span className="text-xs font-normal tabular-nums text-muted-foreground">{exercises.filter((ex) => works(ex, m.id)).length}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </Card>
  );
}

/** Foto, nome e apoio; o botão cobre a linha inteira, como o link de Minha lista */
function Identity({ ex, detail, onOpen }: { ex: ExerciseItem; detail?: string; onOpen: (ex: ExerciseItem) => void }) {
  return (
    <div className="flex min-w-0 items-center gap-3 py-1 text-sm">
      <ExercisePhoto src={ex.frames[0]} className="size-10 rounded-md" />
      <div className="min-w-0">
        <ButtonSurface
          onClick={() => onOpen(ex)}
          className="font-medium after:absolute after:inset-0 hover:no-underline focus-visible:ring-0 focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring active:transform-none"
        >
          {ex.name}
        </ButtonSurface>
        {detail && <span className="block text-xs text-muted-foreground">{detail}</span>}
      </div>
    </div>
  );
}

interface ResultsProps {
  label: string;
  exercises: ExerciseItem[];
  onOpen: (ex: ExerciseItem) => void;
}

const COLUMNS = [
  { key: "name", label: "Exercício", value: (ex: ExerciseItem) => ex.name },
  { key: "muscle", label: "Músculo", width: "w-28", value: (ex: ExerciseItem) => INITIAL_MUSCLES[ex.primary].name },
  { key: "equip", label: "Equipamento", width: "w-32", value: (ex: ExerciseItem) => ex.equip },
  { key: "best", label: "Melhor série", width: "w-28", desc: true, value: (ex: ExerciseItem) => ex.rm1 },
];

function ResultsTable({ label, exercises, onOpen }: ResultsProps) {
  // Sem coluna escolhida, vale a ordem da biblioteca
  const [sort, setSort] = useState<{ key: string; desc: boolean } | null>(null);
  const column = COLUMNS.find((c) => c.key === sort?.key);
  const rows = column
    ? [...exercises].sort((a, b) => {
        const [x, y] = [column.value(a), column.value(b)];
        const order = typeof x === "number" ? x - Number(y) : x.localeCompare(String(y), "pt-BR");
        return sort?.desc ? -order : order;
      })
    : exercises;
  const body = useFlipList<HTMLTableSectionElement>(sort ? `${sort.key}-${sort.desc}` : "");
  return (
    <div className="rounded-lg border bg-card">
      <Table aria-label={label} className="table-fixed [&_td:not(:last-child)]:border-r [&_td]:px-3 [&_td]:py-1 [&_th:not(:last-child)]:border-r [&_th]:h-11 [&_th]:px-3 [&_th]:text-xs [&_thead]:bg-muted/50">
        <TableHeader>
          <TableRow>
            {COLUMNS.map(({ key, label: title, width, desc = false }) => {
              const active = sort?.key === key;
              return (
                <TableSortHead key={key} className={width} direction={active ? (sort.desc ? "desc" : "asc") : undefined} onSort={() => setSort({ key, desc: active ? !sort.desc : desc })}>
                  {title}
                </TableSortHead>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody ref={body}>
          {rows.map((ex) => (
            <TableRow key={ex.id} className="relative">
              <TableCell>
                <Identity ex={ex} onOpen={onOpen} detail={ex.secondary.length ? `Também ${ex.secondary.map((id) => INITIAL_MUSCLES[id].name).join(", ")}` : undefined} />
              </TableCell>
              <TableCell>{INITIAL_MUSCLES[ex.primary].name}</TableCell>
              <TableCell>{ex.equip}</TableCell>
              <TableCell className="tabular-nums">{bestSet(ex)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ResultsList({ label, exercises, onOpen }: ResultsProps) {
  return (
    <ul aria-label={label} className="divide-y rounded-lg border bg-card">
      {exercises.map((ex) => (
        <li key={ex.id} className="relative flex items-center gap-3 p-3">
          <div className="min-w-0 flex-1">
            <Identity ex={ex} onOpen={onOpen} detail={`${INITIAL_MUSCLES[ex.primary].name}, ${ex.equip.toLowerCase()}`} />
          </div>
          {ex.rm1 > 0 && (
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              <span className="sr-only">Melhor série: </span>
              {ex.pr}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

interface ExerciseLibraryProps {
  exercises: ExerciseItem[];
  isMobile: boolean;
  /** A busca fica no cabeçalho da página */
  query: string;
  onClearQuery: () => void;
  onOpen: (ex: ExerciseItem) => void;
  /** Abre o cadastro já com o que a pessoa buscou */
  onCreate: (name?: string, muscle?: MuscleId) => void;
}

/** Biblioteca: escolher o músculo no corpo e ver quem o trabalha como foco ou como apoio */
export function ExerciseLibrary({ exercises, isMobile, query, onClearQuery, onOpen, onCreate }: ExerciseLibraryProps) {
  const [muscle, setMuscle] = useState<MuscleId | null>(null);
  const found = exercises.filter((ex) => matches(ex, query));
  const shown = muscle ? found.filter((ex) => works(ex, muscle)) : found;
  const name = muscle && INITIAL_MUSCLES[muscle].name;
  const groups = name
    ? [
        { title: `Foco em ${name}`, items: shown.filter((ex) => ex.primary === muscle) },
        { title: `${name} como apoio`, items: shown.filter((ex) => ex.primary !== muscle) },
      ].filter((group) => group.items.length)
    : [{ title: null, items: shown }];
  const Results = isMobile ? ResultsList : ResultsTable;

  return (
    <div className={cn("flex", isMobile ? "flex-col gap-4" : "items-start gap-6")}>
      <MuscleFilter muscle={muscle} onMuscle={setMuscle} exercises={found} isMobile={isMobile} />
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <p aria-live="polite" className="text-sm tabular-nums text-muted-foreground">
            {shown.length} {shown.length === 1 ? "exercício" : "exercícios"}
          </p>
          <Button type="button" variant="outline" size="sm" className={cn(isMobile && "h-10 px-3 text-sm")} onClick={() => onCreate()}>
            <Plus aria-hidden />
            Novo exercício
          </Button>
        </div>
        {shown.length === 0 ? (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ListFilter aria-hidden />
              </EmptyMedia>
              <EmptyTitle>Nenhum exercício encontrado</EmptyTitle>
              <EmptyDescription>Tente outro músculo ou busca, ou crie o exercício.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="flex-row flex-wrap justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setMuscle(null);
                  onClearQuery();
                }}
              >
                <RotateCcw aria-hidden />
                Limpar filtros
              </Button>
              <Button type="button" variant="outline" onClick={() => onCreate(query.trim(), muscle ?? undefined)}>
                <Plus aria-hidden />
                Criar exercício
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          groups.map(({ title, items }) => (
            <section key={title ?? ALL} className="flex flex-col gap-2">
              {title && <h2 className="text-sm font-medium">{title}</h2>}
              <Results label={title ?? "Exercícios"} exercises={items} onOpen={onOpen} />
            </section>
          ))
        )}
      </div>
    </div>
  );
}
