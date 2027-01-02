import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Collapse } from "@/components/ui/collapse";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { dayOrToday, dayText, type FieldRule } from "../data/bodyLog";
import { TODAY } from "../data/healthFixtures";
import { DateWheelPicker } from "./DateWheelPicker";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "./dialogFocus";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, ModalActions, useViewportModal } from "./ResponsiveModal";

/** Peças comuns aos registros de cardio e medidas */
export type LoadState = "ready" | "loading" | "error";

/** Carregamento e falha de uma lista; só mostra o conteúdo quando ele chegou */
export function LogState({ state, what, onRetry, children }: { state: LoadState; what: string; onRetry: () => void; children: ReactNode }) {
  const { isMobile } = useViewportModal();
  if (state === "loading") {
    return (
      <div role="status" aria-label={`Carregando ${what}`} className="flex flex-col gap-3">
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} className="h-10 w-full" />
        ))}
      </div>
    );
  }
  if (state === "error") {
    return (
      <Alert role="alert">
        <AlertDescription className="flex flex-wrap items-center gap-2">
          <span>Não foi possível carregar {what}.</span>
          <Button type="button" variant="outline" size="sm" className={cn(isMobile && "h-11")} onClick={onRetry}>
            Tentar de novo
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  return children;
}

interface NumberFieldProps {
  rule: FieldRule;
  value: string;
  /** Valor anterior, só como referência: não é gravado */
  hint?: string;
  optional?: boolean;
  error?: string;
  onChange: (text: string) => void;
}

export function NumberField({ rule, value, hint, optional, error, onChange }: NumberFieldProps) {
  const { isMobile } = useViewportModal();
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>
        {rule.label}
        {optional && <span className="font-normal text-muted-foreground"> (opcional)</span>}
      </Label>
      <div className="relative">
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          inputMode={rule.decimals ? "decimal" : "numeric"}
          autoComplete="off"
          maxLength={6}
          aria-invalid={Boolean(error)}
          aria-describedby={note ? `${id}-note` : undefined}
          className={cn("pr-12 tabular-nums", isMobile && "h-11 max-md:h-11", error && "border-now")}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{rule.unit}</span>
      </div>
      {note && (
        <p id={`${id}-note`} role={error ? "alert" : undefined} className={cn("text-xs leading-snug tabular-nums", error ? "text-now" : "text-muted-foreground")}>
          {note}
        </p>
      )}
    </div>
  );
}

/** Hoje é o caso comum: a roda de datas só abre se a pessoa quiser outro dia */
export function DayField({ value, error, onChange }: { value: string; error?: string; onChange: (iso: string) => void }) {
  const { isMobile } = useViewportModal();
  const [open, setOpen] = useState(false);
  const id = useId();
  const text = value === TODAY ? `Hoje, ${dayText(value)}` : dayText(value);
  return (
    <div className="flex flex-col gap-1.5">
      <span id={id} className="text-sm font-medium leading-none">Data</span>
      <Button type="button" variant="outline" aria-expanded={open} aria-labelledby={`${id} ${id}-value`} onClick={() => setOpen(!open)} className={cn("justify-start font-normal", isMobile && "h-11")}>
        <CalendarDays aria-hidden className="text-muted-foreground" />
        <span id={`${id}-value`}>{text}</span>
        <ChevronDown aria-hidden className={cn("ml-auto text-muted-foreground transition-transform motion-reduce:transition-none", open && "rotate-180")} />
      </Button>
      <Collapse open={open}>
        <div className="pt-2">
          <DateWheelPicker label="Escolher o dia" value={value} startAt={TODAY} minYear={Number(TODAY.slice(0, 4)) - 1} maxYear={Number(TODAY.slice(0, 4))} onChange={onChange} />
        </div>
      </Collapse>
      {error && <p role="alert" className="text-xs text-now">{error}</p>}
    </div>
  );
}

interface LogDialogProps {
  open: boolean;
  title: string;
  description: string;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}

export function LogDialog({ open, title, description, onOpenChange, children }: LogDialogProps) {
  const openerRef = useRef<Element | null>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={(e) => {
          openerRef.current = document.activeElement;
          focusDialogTitle(e);
        }}
        // O modal abre sem gatilho próprio: o foco volta a quem abriu, se ainda estiver na tela
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (openerRef.current instanceof HTMLElement) openerRef.current.focus({ preventScroll: true });
        }}
        className="flex max-h-[88dvh] max-w-md flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 space-y-0 border-b border-border/60 py-4 pl-5 pr-14">
          <DialogTitle {...dialogTitleProps} className={cn("text-base font-semibold leading-5", dialogTitleFocusCls)}>
            {title}
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs">{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

interface LogFormProps {
  saveLabel: string;
  /** Só ao editar; a pergunta aparece no próprio rodapé */
  remove?: { question: string; onConfirm: () => void };
  onCancel: () => void;
  onSubmit: () => void;
  children: ReactNode;
}

export function LogForm({ saveLabel, remove, onCancel, onSubmit, children }: LogFormProps) {
  const [asking, setAsking] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!asking) onSubmit();
  };
  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
      {asking && remove ? (
        <ModalActions
          info={<span role="alert" className="text-sm text-foreground">{remove.question}</span>}
          secondary={
            <Button type="button" variant="ghost" size="sm" autoFocus onClick={() => setAsking(false)}>
              Manter
            </Button>
          }
        >
          <Button type="button" variant="destructive" size="sm" onClick={remove.onConfirm}>
            Excluir
          </Button>
        </ModalActions>
      ) : (
        <ModalActions
          onCancel={onCancel}
          secondary={
            remove && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setAsking(true)}>
                Excluir
              </Button>
            )
          }
        >
          <Button type="submit" size="sm">
            {saveLabel}
          </Button>
        </ModalActions>
      )}
    </form>
  );
}

export const logDay = (iso: string) => (iso === TODAY ? "de hoje" : `de ${dayOrToday(iso)}`);
