import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { byNewest, dayOrToday, daysBefore, fieldError, fieldText, MEASURE_KEYS, MEASURES, parseField, type MeasureKey, type MeasureLog } from "../data/bodyLog";
import { fmt1, TODAY } from "../data/healthFixtures";
import { ButtonSurface } from "./ButtonSurface";
import { EmptyResult } from "./EmptyResult";
import { DayField, LogDialog, logDay, LogForm, LogState, NumberField, type LoadState } from "./LogForm";
import { MeasuresChart } from "./MeasuresChart";
import { useViewportModal } from "./ResponsiveModal";

interface MeasuresSectionProps {
  logs: MeasureLog[];
  state: LoadState;
  days: number;
  /** Mesmo ajuste das curvas de peso do exemplo */
  shift: number;
  onRetry: () => void;
  onLogs: (logs: MeasureLog[]) => void;
  onToast: (msg: string, undo?: () => void) => void;
}

const filled = (log: MeasureLog) => MEASURE_KEYS.flatMap((key) => (log[key] === undefined ? [] : [{ key, value: log[key] }]));
const logText = (log: MeasureLog) => filled(log).map(({ key, value }) => `${MEASURES[key].label} ${fmt1(value)}`).join(" · ");

interface MeasureFormProps {
  /** Dia que está sendo corrigido; sem ele, registra hoje */
  editing: string | null;
  logs: MeasureLog[];
  onSave: (log: MeasureLog) => void;
  onDelete: () => void;
  onClose: () => void;
}

function MeasureForm({ editing, logs, onSave, onDelete, onClose }: MeasureFormProps) {
  const [date, setDate] = useState(editing ?? TODAY);
  const [typed, setTyped] = useState<Partial<Record<MeasureKey, string>>>({});
  const [checked, setChecked] = useState(false);
  const sameDay = logs.find((log) => log.date === date);
  // O que já foi medido no dia vem preenchido; o digitado prevalece ao trocar a data
  const textOf = (key: MeasureKey) => typed[key] ?? fieldText(sameDay?.[key]);
  const values = MEASURE_KEYS.map((key) => ({ key, value: parseField(textOf(key), MEASURES[key]) }));
  const empty = values.every(({ value }) => value === undefined);
  const future = date > TODAY;

  const submit = () => {
    if (empty || future || values.some(({ value }) => value === null)) return setChecked(true);
    onSave({ date, ...Object.fromEntries(values.filter(({ value }) => value !== undefined).map(({ key, value }) => [key, value])) });
  };

  return (
    <LogForm saveLabel="Salvar medidas" onCancel={onClose} onSubmit={submit} remove={editing ? { question: `Excluir as medidas ${logDay(editing)}?`, onConfirm: onDelete } : undefined}>
      <div className="grid grid-cols-2 gap-x-3 gap-y-4">
        {values.map(({ key, value }) => {
          const last = byNewest(logs).find((log) => log.date < date && log[key] !== undefined);
          return (
            <NumberField
              key={key}
              rule={MEASURES[key]}
              value={textOf(key)}
              hint={last ? `Última: ${fmt1(last[key]!)} em ${dayOrToday(last.date)}` : undefined}
              error={checked && value === null ? fieldError(MEASURES[key]) : undefined}
              onChange={(text) => setTyped((prev) => ({ ...prev, [key]: text }))}
            />
          );
        })}
      </div>
      {checked && empty && <p role="alert" className="text-xs text-now">Preencha pelo menos uma medida.</p>}
      <p className="text-xs leading-relaxed text-muted-foreground">Preencha só o que mediu. Use sempre o mesmo lado para braço e coxa.</p>
      {!editing && (
        <>
          <DayField value={date} onChange={setDate} error={future ? "Escolha hoje ou um dia que já passou." : undefined} />
          {sameDay && <p role="status" className="text-xs text-muted-foreground">Este dia já tem medidas. Salvar corrige o registro.</p>}
        </>
      )}
    </LogForm>
  );
}

/** Última medida e variação no período; serve também para escolher a do gráfico */
function MeasureTile({ name, logs, days, active, onSelect }: { name: MeasureKey; logs: MeasureLog[]; days: number; active: boolean; onSelect: () => void }) {
  const taken = byNewest(logs).filter((log) => log[name] !== undefined);
  const inPeriod = taken.filter((log) => log.date >= daysBefore(days));
  const first = inPeriod[inPeriod.length - 1];
  const delta = inPeriod.length > 1 ? inPeriod[0][name]! - first[name]! : null;
  const change = delta === null ? null : Math.abs(delta) < 0.05 ? `Igual a ${dayOrToday(first.date)}` : `${delta > 0 ? "+" : "−"}${fmt1(Math.abs(delta))} desde ${dayOrToday(first.date)}`;
  return (
    <ButtonSurface
      aria-pressed={active}
      onClick={onSelect}
      className={cn("min-h-11 rounded-lg border p-3", active ? "border-foreground bg-muted/40" : "border-border")}
    >
      <span className={cn("block text-xs", active ? "font-semibold text-foreground" : "text-muted-foreground")}>{MEASURES[name].label}</span>
      <span className="mt-0.5 block text-lg font-semibold tabular-nums text-foreground">
        {taken.length ? fmt1(taken[0][name]!) : "—"}
        {taken.length > 0 && <span className="ml-1 text-xs font-normal text-muted-foreground">cm</span>}
      </span>
      <span className="mt-0.5 block text-xs tabular-nums text-muted-foreground">{change ?? (taken.length ? `Medida em ${dayOrToday(taken[0].date)}` : "Ainda sem medida")}</span>
    </ButtonSurface>
  );
}

export function MeasuresSection({ logs, state, days, shift, onRetry, onLogs, onToast }: MeasuresSectionProps) {
  const { isMobile } = useViewportModal();
  const [measure, setMeasure] = useState<MeasureKey>("waist");
  const [dialog, setDialog] = useState<{ open: boolean; day: string | null }>({ open: false, day: null });
  const close = () => setDialog((prev) => ({ ...prev, open: false }));
  const shown = byNewest(logs).filter((log) => log.date >= daysBefore(days));

  return (
    <section aria-label="Medidas corporais" className={cn("flex flex-col gap-4", !isMobile && "rounded-lg border border-border bg-card p-5")}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">Medidas corporais</h2>
        <Button size="sm" variant={isMobile ? "ghost" : "outline"} className={cn(isMobile && "h-11")} disabled={state !== "ready"} onClick={() => setDialog({ open: true, day: null })}>
          <Plus aria-hidden />
          Registrar medidas
        </Button>
      </div>
      <LogState state={state} what="as medidas" onRetry={onRetry}>
        {logs.length === 0 ? (
          <EmptyResult title="Nenhuma medida registrada" description="Anote cintura, braço, peito ou coxa. Basta uma para começar a acompanhar ao lado do peso." />
        ) : (
          <div className={cn("grid", isMobile ? "gap-5" : "grid-cols-1 gap-6 desktop:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]")}>
            <div className="flex min-w-0 flex-col gap-4">
              <div role="group" aria-label="Medida mostrada no gráfico" className={cn("grid gap-2", isMobile ? "grid-cols-2" : "grid-cols-4")}>
                {MEASURE_KEYS.map((key) => (
                  <MeasureTile key={key} name={key} logs={logs} days={days} active={key === measure} onSelect={() => setMeasure(key)} />
                ))}
              </div>
              <MeasuresChart logs={logs} measure={measure} days={days} shift={shift} isMobile={isMobile} />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-medium text-muted-foreground">Registros do período</h3>
              {shown.length === 0 && <p role="status" className="py-4 text-xs text-muted-foreground">Nenhuma medida neste período. Escolha um período maior.</p>}
              <ul className="divide-y divide-border/60">
                {shown.map((log) => (
                  <li key={log.date}>
                    <ButtonSurface
                      onClick={() => setDialog({ open: true, day: log.date })}
                      aria-label={`Editar medidas ${logDay(log.date)}: ${logText(log)}`}
                      className="flex min-h-14 w-full flex-col justify-center gap-0.5 rounded-lg py-2 focus-visible:ring-inset"
                    >
                      <span className="text-sm font-medium text-foreground">{dayOrToday(log.date)}</span>
                      <span className="text-xs tabular-nums text-muted-foreground">{logText(log)}</span>
                    </ButtonSurface>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </LogState>
      <LogDialog open={dialog.open} onOpenChange={(open) => !open && close()} title={dialog.day ? `Medidas ${logDay(dialog.day)}` : "Registrar medidas"} description="Em centímetros, um registro por dia.">
        <MeasureForm
          editing={dialog.day}
          logs={logs}
          onClose={close}
          onSave={(saved) => {
            const again = logs.some((log) => log.date === saved.date);
            onLogs([saved, ...logs.filter((log) => log.date !== saved.date)]);
            onToast(again ? `Medidas ${logDay(saved.date)} corrigidas` : "Medidas registradas", () => onLogs(logs));
            close();
          }}
          onDelete={() => {
            onLogs(logs.filter((log) => log.date !== dialog.day));
            onToast("Medidas excluídas");
            close();
          }}
        />
      </LogDialog>
    </section>
  );
}
