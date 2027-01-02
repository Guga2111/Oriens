import { useId, useRef, useState, type FormEvent } from "react";
import { GenderFemale, GenderMale, type Icon } from "@phosphor-icons/react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { shake } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { DateWheelPicker } from "./DateWheelPicker";
import { HealthPlanSummary } from "./HealthPlanSummary";
import { dialogTitleProps, focusDialogTitle } from "./dialogFocus";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, ModalActions, useViewportModal } from "./ResponsiveModal";
import { fmt1, fmtInt } from "../data/healthFixtures";
import {
  ACTIVITY_LEVELS,
  ageOf,
  CURRENT_YEAR,
  MAX_AGE,
  MAX_KCAL,
  MIN_AGE,
  minKcal,
  minTargetKg,
  weeklyOptions,
  type ActivityLevel,
  type HealthProfile,
  type Sex,
  type WeightGoal,
} from "../data/healthProfile";

interface HealthOnboardingProps {
  open: boolean;
  /** Perfil salvo; ausente no primeiro acesso */
  profile: HealthProfile | null;
  currentKg: number;
  onClose: () => void;
  onSave: (profile: HealthProfile) => void;
}

interface Draft {
  sex: Sex | "";
  birth: string;
  height: string;
  weight: string;
  activity: ActivityLevel | "";
  goal: WeightGoal | "";
  target: string;
  weekly: number;
  /** Vazio usa as calorias calculadas */
  kcal: string | null;
}

const EMPTY: Draft = { sex: "", birth: "", height: "", weight: "", activity: "", goal: "", target: "", weekly: 0.25, kcal: null };
const BIRTH_START = "1995-06-15";
const STEPS = ["Sobre você", "Sua rotina", "Seu objetivo", "Seu plano"] as const;
const SEXES: { value: Sex; label: string; icon: Icon; tone: string }[] = [
  { value: "F", label: "Feminino", icon: GenderFemale, tone: "[&_svg]:text-label-pink-dot data-[state=on]:border-label-pink-dot data-[state=on]:bg-label-pink data-[state=on]:text-label-pink-foreground data-[state=on]:hover:bg-label-pink data-[state=on]:hover:text-label-pink-foreground" },
  { value: "M", label: "Masculino", icon: GenderMale, tone: "[&_svg]:text-label-blue-dot data-[state=on]:border-label-blue-dot data-[state=on]:bg-label-blue data-[state=on]:text-label-blue-foreground data-[state=on]:hover:bg-label-blue data-[state=on]:hover:text-label-blue-foreground" },
];
const GOALS: { value: WeightGoal; label: string }[] = [
  { value: "lose", label: "Perder" },
  { value: "keep", label: "Manter" },
  { value: "gain", label: "Ganhar" },
];

const toText = (n: number) => String(n).replace(".", ",");
const toNumber = (text: string) => (text.trim() ? Number(text.trim().replace(",", ".")) : NaN);
const inRange = (n: number, min: number, max: number) => n >= min && n <= max;

const draftFrom = (p: HealthProfile): Draft => ({
  sex: p.sex,
  birth: p.birthDate,
  height: String(p.heightCm),
  weight: toText(p.startKg),
  activity: p.activity,
  goal: p.goal,
  target: toText(p.targetKg),
  weekly: p.weeklyKg || 0.25,
  kcal: p.manualKcal ? String(p.manualKcal) : null,
});

function toProfile(d: Draft, currentKg: number, profile: HealthProfile | null): HealthProfile {
  const goal = d.goal || "keep";
  const options = weeklyOptions(goal, currentKg);
  return {
    sex: d.sex || "F",
    birthDate: d.birth,
    heightCm: toNumber(d.height),
    startKg: profile?.startKg ?? currentKg,
    activity: d.activity || "sedentary",
    goal,
    targetKg: goal === "keep" ? currentKg : toNumber(d.target),
    weeklyKg: goal === "keep" ? 0 : options.includes(d.weekly) ? d.weekly : options[0],
    manualKcal: d.kcal === null ? undefined : toNumber(d.kcal),
  };
}

type Errors = Partial<Record<keyof Draft, string>>;

function targetError(d: Draft, kg: number): string | undefined {
  const target = toNumber(d.target);
  const min = minTargetKg(toNumber(d.height));
  if (!inRange(target, 30, 250)) return "Informe o peso que quer alcançar.";
  if (d.goal === "gain") return target > kg ? undefined : `Para ganhar, use mais que ${fmt1(kg)} kg.`;
  if (target >= kg) return `Para perder, use menos que ${fmt1(kg)} kg.`;
  return target < min ? `Para a sua altura, a meta mínima é ${fmt1(min)} kg.` : undefined;
}

function birthError(birth: string): string | undefined {
  if (!birth) return "Role para escolher o dia, o mês e o ano.";
  return ageOf(birth) < MIN_AGE ? `O cálculo vale a partir de ${MIN_AGE} anos.` : undefined;
}

function validate(step: number, d: Draft, kg: number): Errors {
  if (step === 0) {
    return {
      sex: d.sex ? undefined : "Escolha uma opção.",
      birth: birthError(d.birth),
      height: inRange(toNumber(d.height), 120, 230) ? undefined : "Informe a altura em cm, como 175.",
      weight: inRange(kg, 30, 250) ? undefined : "Informe o peso em kg, como 80,5.",
    };
  }
  if (step === 1) return { activity: d.activity ? undefined : "Escolha a opção mais próxima." };
  if (step === 2) return { goal: d.goal ? undefined : "Escolha um objetivo.", target: d.goal && d.goal !== "keep" ? targetError(d, kg) : undefined };
  const floor = minKcal(d.sex || "F");
  return { kcal: d.kcal === null || inRange(toNumber(d.kcal), floor, MAX_KCAL) ? undefined : `Use entre ${fmtInt(floor)} e ${fmtInt(MAX_KCAL)} kcal.` };
}

/** Rótulo, campo e erro ligados por id */
function Field({ label, hint, error, unit, ...input }: { label: string; hint?: string; error?: string; unit?: string } & React.ComponentProps<typeof Input>) {
  const id = useId();
  const { isMobile } = useViewportModal();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input id={id} aria-invalid={Boolean(error)} aria-describedby={`${id}-note`} autoComplete="off" className={cn("tabular-nums", isMobile && "h-11", unit && "pr-12")} {...input} />
        {unit && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{unit}</span>}
      </div>
      <FieldNote id={`${id}-note`} error={error} hint={hint} />
    </div>
  );
}

function FieldNote({ id, error, hint }: { id?: string; error?: string; hint?: string }) {
  if (!error && !hint) return null;
  return (
    <p id={id} role={error ? "alert" : undefined} className={cn("text-xs leading-relaxed", error ? "t-error text-now" : "text-muted-foreground")}>
      {error ?? hint}
    </p>
  );
}

/** Escolha única com seleção neutra */
function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  error,
  hint,
  stacked = false,
}: {
  label: string;
  value: T | "";
  options: { value: T; label: string; hint?: string; icon?: Icon; /** Cores no lugar da seleção neutra */ tone?: string }[];
  onChange: (value: T) => void;
  error?: string;
  hint?: string;
  stacked?: boolean;
}) {
  const id = useId();
  const { isMobile } = useViewportModal();
  return (
    <div className="flex flex-col gap-2">
      <span id={id} className="text-sm font-medium leading-none">{label}</span>
      <ToggleGroup
        type="single"
        variant="outline"
        value={value}
        onValueChange={(v) => v && onChange(v as T)}
        aria-labelledby={id}
        data-invalid={Boolean(error)}
        className={cn("gap-2", stacked && "flex-col")}
      >
        {options.map((o) => (
          <ToggleGroupItem
            key={o.value}
            value={o.value}
            className={cn(
              "h-auto flex-1 font-normal data-[state=on]:border-foreground data-[state=on]:bg-muted data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:hover:bg-muted data-[state=on]:hover:text-foreground",
              isMobile ? "min-h-11" : "min-h-9",
              stacked && "w-full flex-col items-start gap-0.5 px-4 py-3",
              o.tone,
            )}
          >
            {o.icon && <o.icon aria-hidden />}
            {o.label}
            {o.hint && <span className="text-xs font-normal text-muted-foreground">{o.hint}</span>}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <FieldNote error={error} hint={hint} />
    </div>
  );
}

function AboutStep({ draft, errors, editing, onChange }: { draft: Draft; errors: Errors; editing: boolean; onChange: (patch: Partial<Draft>) => void }) {
  return (
    <>
      <Choice
        label="Sexo"
        hint="Entra só na fórmula do gasto de calorias."
        value={draft.sex}
        options={SEXES}
        onChange={(sex) => onChange({ sex })}
        error={errors.sex}
      />
      <DateWheelPicker
        label="Data de nascimento"
        value={draft.birth}
        startAt={BIRTH_START}
        minYear={CURRENT_YEAR - MAX_AGE}
        maxYear={CURRENT_YEAR - MIN_AGE}
        summary={draft.birth && `${ageOf(draft.birth)} anos`}
        onChange={(birth) => onChange({ birth })}
        error={errors.birth}
      />
      <div className={cn("grid gap-4", !editing && "grid-cols-2")}>
        <Field label="Altura" unit="cm" inputMode="numeric" placeholder="175" value={draft.height} onChange={(e) => onChange({ height: e.target.value })} error={errors.height} />
        {!editing && (
          <Field label="Peso de hoje" unit="kg" inputMode="decimal" placeholder="80,5" value={draft.weight} onChange={(e) => onChange({ weight: e.target.value })} error={errors.weight} />
        )}
      </div>
    </>
  );
}

function GoalStep({ draft, kg, errors, onChange }: { draft: Draft; kg: number; errors: Errors; onChange: (patch: Partial<Draft>) => void }) {
  const rates = draft.goal ? weeklyOptions(draft.goal, kg) : [];
  return (
    <>
      <Choice label="O que você quer fazer com o peso?" value={draft.goal} options={GOALS} onChange={(goal) => onChange({ goal, target: "", weekly: 0.25 })} error={errors.goal} />
      {draft.goal && draft.goal !== "keep" && (
        <>
          <Field label="Peso desejado" unit="kg" inputMode="decimal" hint={`Hoje: ${fmt1(kg)} kg`} value={draft.target} onChange={(e) => onChange({ target: e.target.value })} error={errors.target} />
          <Choice
            label="Ritmo por semana"
            value={String(rates.includes(draft.weekly) ? draft.weekly : rates[0])}
            options={rates.map((r) => ({ value: String(r), label: `${r.toLocaleString("pt-BR")} kg` }))}
            onChange={(r) => onChange({ weekly: Number(r) })}
            hint="Um ritmo menor é mais fácil de manter."
          />
        </>
      )}
    </>
  );
}

export function HealthOnboarding({ open, profile, currentKg, onClose, onSave }: HealthOnboardingProps) {
  const { isMobile } = useViewportModal();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const editing = profile !== null;

  // Ajuste durante o render: os campos já abrem preenchidos, sem um quadro vazio
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setStep(0);
      setErrors({});
      // No primeiro acesso, fechar sem querer não apaga o que já foi digitado
      if (profile) setDraft(draftFrom(profile));
    }
  }

  const kg = editing ? currentKg : toNumber(draft.weight);
  // Mudar qualquer dado volta às calorias calculadas
  const set = (patch: Partial<Draft>) => {
    setDraft((prev) => ({ ...prev, kcal: null, ...patch }));
    setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !(k in patch))));
  };

  const goTo = (next: number) => {
    setStep(next);
    setErrors({});
    requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found = validate(step, draft, kg);
    if (Object.values(found).some(Boolean)) {
      setErrors(found);
      requestAnimationFrame(() => {
        const invalid = Array.from(formRef.current?.querySelectorAll<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]') ?? []);
        invalid.forEach(shake);
        invalid.find((el) => el.ariaInvalid === "true")?.focus();
      });
      return;
    }
    if (step < STEPS.length - 1) goTo(step + 1);
    else onSave(toProfile(draft, kg, profile));
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        onOpenAutoFocus={focusDialogTitle}
        onInteractOutside={(e) => e.preventDefault()}
        className={cn("flex max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0 focus:outline-none", isMobile && "h-[88%]")}
      >
        <DialogHeader className="gap-3 space-y-0 border-b border-border/60 px-5 pb-4 pt-4">
          <div className="flex items-center gap-1 pr-9">
            {step > 0 && (
              <Button type="button" variant="ghost" size="icon" aria-label="Voltar um passo" onClick={() => goTo(step - 1)} className={cn("-ml-2", isMobile && "size-10")}>
                <ArrowLeft aria-hidden />
              </Button>
            )}
            <div className="min-w-0">
              <DialogDescription className="text-xs tabular-nums">
                {editing ? "Perfil e metas" : "Primeiros passos"} · {step + 1} de {STEPS.length}
              </DialogDescription>
              {/* Abre sozinho no primeiro acesso, e o navegador mostraria o anel de teclado: o título recebe foco sem anel */}
              <DialogTitle ref={titleRef} {...dialogTitleProps} className="mt-1 text-base font-semibold leading-5 focus:outline-none">
                {STEPS[step]}
              </DialogTitle>
            </div>
          </div>
          <Progress value={((step + 1) / STEPS.length) * 100} aria-label="Progresso do preenchimento" className="h-1" />
        </DialogHeader>

        <form ref={formRef} onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className={cn("flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-5 py-5", !isMobile && "min-h-[22rem]")}>
            {step === 0 && <AboutStep draft={draft} errors={errors} editing={editing} onChange={set} />}
            {step === 1 && (
              <Choice label="Quanto você se movimenta?" stacked value={draft.activity} options={ACTIVITY_LEVELS} onChange={(activity) => set({ activity })} error={errors.activity} />
            )}
            {step === 2 && <GoalStep draft={draft} kg={kg} errors={errors} onChange={set} />}
            {step === 3 && <HealthPlanSummary profile={toProfile(draft, kg, profile)} currentKg={kg} kcalText={draft.kcal} error={errors.kcal} onKcal={(kcal) => set({ kcal })} />}
          </div>
          <ModalActions
            secondary={
              !editing && step === 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                  Agora não
                </Button>
              )
            }
          >
            <Button type="submit" size="sm">
              {step < STEPS.length - 1 ? "Continuar" : editing ? "Salvar metas" : "Salvar e ver o tour"}
            </Button>
          </ModalActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
