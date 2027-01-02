import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { byNewest, CARDIO_FIELDS, CARDIO_KINDS, cardioText, dayOrToday, fieldError, fieldText, parseField, type CardioKind, type CardioLog } from "../data/bodyLog";
import { TODAY } from "../data/healthFixtures";
import { ButtonSurface } from "./ButtonSurface";
import { EmptyResult } from "./EmptyResult";
import { DayField, LogDialog, logDay, LogForm, LogState, NumberField, type LoadState } from "./LogForm";
import { useViewportModal } from "./ResponsiveModal";

interface CardioSectionProps {
  logs: CardioLog[];
  state: LoadState;
  onRetry: () => void;
  onLogs: (logs: CardioLog[]) => void;
  onToast: (msg: string) => void;
}

function CardioForm({ log, onSave, onDelete, onClose }: { log: CardioLog | null; onSave: (log: CardioLog) => void; onDelete: () => void; onClose: () => void }) {
  const { isMobile } = useViewportModal();
  const kindId = useId();
  const [kind, setKind] = useState<CardioKind | "">(log?.kind ?? "");
  const [date, setDate] = useState(log?.date ?? TODAY);
  const [text, setText] = useState({ minutes: fieldText(log?.minutes), km: fieldText(log?.km), kcal: fieldText(log?.kcal) });
  const [checked, setChecked] = useState(false);

  const minutes = parseField(text.minutes, CARDIO_FIELDS.minutes);
  const km = parseField(text.km, CARDIO_FIELDS.km);
  const kcal = parseField(text.kcal, CARDIO_FIELDS.kcal);
  const future = date > TODAY;
  const submit = () => {
    if (!kind || minutes === null || minutes === undefined || km === null || kcal === null || future) return setChecked(true);
    onSave({ id: log?.id ?? `c-${Date.now()}`, date, kind, minutes, km, kcal });
  };
  const field = (key: keyof typeof CARDIO_FIELDS, value: number | null | undefined) => ({
    rule: CARDIO_FIELDS[key],
    value: text[key],
    onChange: (next: string) => setText((prev) => ({ ...prev, [key]: next })),
    error: checked && (value === null || (key === "minutes" && value === undefined)) ? fieldError(CARDIO_FIELDS[key]) : undefined,
  });

  return (
    <LogForm saveLabel={log ? "Salvar" : "Registrar"} onCancel={onClose} onSubmit={submit} remove={log ? { question: "Excluir este cardio?", onConfirm: onDelete } : undefined}>
      <div className="flex flex-col gap-1.5">
        <Label id={kindId}>Modalidade</Label>
        <Select value={kind} onValueChange={(value) => setKind(value as CardioKind)}>
          <SelectTrigger aria-labelledby={kindId} aria-invalid={checked && !kind} className={cn(isMobile && "h-11 max-md:h-11", checked && !kind && "border-now")}>
            <SelectValue placeholder="Escolha" />
          </SelectTrigger>
          <SelectContent>
            {CARDIO_KINDS.map((option) => (
              <SelectItem key={option} value={option} className={cn(isMobile && "min-h-11")}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {checked && !kind && <p role="alert" className="text-xs text-now">Escolha a modalidade.</p>}
      </div>
      <NumberField {...field("minutes", minutes)} />
      <div className="grid grid-cols-2 gap-3">
        <NumberField optional {...field("km", km)} />
        <NumberField optional {...field("kcal", kcal)} />
      </div>
      <DayField value={date} onChange={setDate} error={future ? "Escolha hoje ou um dia que já passou." : undefined} />
    </LogForm>
  );
}

/** Registro à parte dos treinos: não entra em séries, volume, recorde, fadiga, rodízio nem dieta */
export function CardioSection({ logs, state, onRetry, onLogs, onToast }: CardioSectionProps) {
  const { isMobile } = useViewportModal();
  const [dialog, setDialog] = useState<{ open: boolean; log: CardioLog | null }>({ open: false, log: null });
  const close = () => setDialog((prev) => ({ ...prev, open: false }));
  const add = () => setDialog({ open: true, log: null });
  const { log } = dialog;

  return (
    <section aria-label="Cardio" className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">Cardio</h2>
        <Button size="sm" variant="ghost" className={cn(isMobile && "h-11")} disabled={state !== "ready"} onClick={add}>
          <Plus aria-hidden />
          Registrar cardio
        </Button>
      </div>
      <LogState state={state} what="o cardio" onRetry={onRetry}>
        {logs.length === 0 ? (
          <EmptyResult title="Nenhum cardio registrado" description="Anote corrida, bicicleta e outros. Só a modalidade e a duração são obrigatórias." />
        ) : (
          <ul className="divide-y divide-border/60">
            {byNewest(logs).map((item) => (
              <li key={item.id}>
                <ButtonSurface
                  onClick={() => setDialog({ open: true, log: item })}
                  aria-label={`Editar ${item.kind} ${logDay(item.date)}, ${cardioText(item)}`}
                  className="flex min-h-14 w-full flex-col justify-center gap-0.5 rounded-lg py-2 focus-visible:ring-inset"
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">{item.kind}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{dayOrToday(item.date)}</span>
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">{cardioText(item)}</span>
                </ButtonSurface>
              </li>
            ))}
          </ul>
        )}
      </LogState>
      <LogDialog open={dialog.open} onOpenChange={(open) => !open && close()} title={log ? "Editar cardio" : "Registrar cardio"} description="Não conta como série, volume ou fadiga.">
        <CardioForm
          key={log?.id ?? "novo"}
          log={log}
          onClose={close}
          onSave={(saved) => {
            onLogs(log ? logs.map((item) => (item.id === log.id ? saved : item)) : [saved, ...logs]);
            onToast(log ? "Cardio corrigido" : `Cardio registrado: ${saved.kind}, ${saved.minutes} min`);
            close();
          }}
          onDelete={() => {
            onLogs(logs.filter((item) => item.id !== log?.id));
            onToast("Cardio excluído");
            close();
          }}
        />
      </LogDialog>
    </section>
  );
}
