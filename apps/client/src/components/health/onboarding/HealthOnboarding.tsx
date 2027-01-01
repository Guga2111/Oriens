import { useId, useRef, useState, type FormEvent } from 'react';
import { GenderFemaleIcon } from '@phosphor-icons/react/dist/csr/GenderFemale';
import { GenderMaleIcon } from '@phosphor-icons/react/dist/csr/GenderMale';
import { ArrowLeft } from 'lucide-react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { DateWheel } from '@/components/health/onboarding/DateWheel';
import { ChoiceField, NumberField, type ChoiceOption } from '@/components/health/onboarding/fields';
import { PlanStep } from '@/components/health/onboarding/PlanStep';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useCheckPlan, usePlanPreview, useSaveHealthProfile } from '@/hooks/useHealth';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { apiError } from '@/lib/api-error';
import { ACTIVITY_LEVELS, WEIGHT_GOALS, formatPace, formatTyped, toNumber } from '@/lib/health';
import {
  AGE_YEARS, EMPTY_DRAFT, PLAN_STEP, STEP_TITLES, ageOn, draftOf, draftPace, paceOptions, profileInput, refusedFields, stepErrors,
  type DraftErrors, type ProfileDraft,
} from '@/lib/health-profile';
import { shake } from '@/lib/motion';
import { isWorkVersionConflict } from '@/lib/work-form';
import { cn } from '@/lib/utils';
import type { PhysicalProfile, Sex } from '@/types/health';

const KCAL_DELAY_MS = 350;
/** 44 px for a finger around a button that looks smaller. */
const FOOTER_BUTTON = 'max-md:relative max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-0.5';
const SEXES: ChoiceOption<Sex>[] = [
  { value: 'FEMALE', label: 'Feminino', icon: GenderFemaleIcon, tone: '[&_svg]:text-label-pink-dot data-[state=on]:border-label-pink-dot data-[state=on]:bg-label-pink data-[state=on]:text-label-pink-foreground data-[state=on]:hover:bg-label-pink data-[state=on]:hover:text-label-pink-foreground' },
  { value: 'MALE', label: 'Masculino', icon: GenderMaleIcon, tone: '[&_svg]:text-label-blue-dot data-[state=on]:border-label-blue-dot data-[state=on]:bg-label-blue data-[state=on]:text-label-blue-foreground data-[state=on]:hover:bg-label-blue data-[state=on]:hover:text-label-blue-foreground' },
];
const CONFLICT = 'Seu perfil mudou desde que esta tela abriu. O que você digitou continua aqui: salve de novo para usar estes dados.';
const UNREACHABLE = 'Não foi possível falar com o Oriens. O que você digitou continua aqui: tente de novo.';

const weightText = (kg: number | null) => (kg === null ? '' : formatTyped(kg));

/** `saved` is the profile being changed; null in the first steps. Without any weighing, both ask the weight. */
type StepProps = { draft: ProfileDraft; saved: PhysicalProfile | null; asksWeight: boolean; errors: DraftErrors; onChange: (patch: Partial<ProfileDraft>) => void };

function AboutStep({ draft, asksWeight, errors, onChange, today }: StepProps & { today: string }) {
  const year = Number(today.slice(0, 4));
  return (
    <>
      <ChoiceField label="Sexo" hint="Entra só na fórmula do gasto de calorias." value={draft.sex} options={SEXES} error={errors.sex} onValue={sex => onChange({ sex })} />
      <DateWheel label="Data de nascimento" value={draft.birthDate} years={{ from: year - AGE_YEARS.max, to: year - AGE_YEARS.min }}
        summary={draft.birthDate && `${ageOn(draft.birthDate, today)} anos`} error={errors.birthDate} onValue={birthDate => onChange({ birthDate })} />
      <div className={cn('grid gap-4', asksWeight && 'grid-cols-2')}>
        <NumberField label="Altura" unit="cm" inputMode="numeric" placeholder="175" value={draft.height} error={errors.height} onValue={height => onChange({ height })} />
        {asksWeight && <NumberField label="Peso de hoje" unit="kg" inputMode="decimal" placeholder="80,5" value={draft.weight} error={errors.weight} onValue={weight => onChange({ weight })} />}
      </div>
    </>
  );
}

function GoalStep({ draft, saved, asksWeight, errors, onChange }: StepProps) {
  const kg = toNumber(draft.weight);
  return (
    <>
      <ChoiceField label="O que você quer fazer com o peso?" value={draft.goal} options={WEIGHT_GOALS} error={errors.goal}
        onValue={goal => onChange({ goal, target: '', pace: EMPTY_DRAFT.pace })} />
      {draft.goal && draft.goal !== 'MAINTAIN' && (
        <>
          <NumberField label="Peso desejado" unit="kg" inputMode="decimal" hint={asksWeight ? `Hoje: ${formatTyped(kg)} kg` : `Tendência de hoje: ${formatTyped(kg)} kg`} value={draft.target} error={errors.target} onValue={target => onChange({ target })} />
          <ChoiceField label="Ritmo por semana" value={String(draftPace(draft, saved))} hint="Um ritmo menor é mais fácil de manter." error={errors.pace}
            options={paceOptions(draft.goal, kg, saved).map(pace => ({ value: String(pace), label: `${formatPace(pace)} kg` }))}
            onValue={pace => onChange({ pace: Number(pace) })} />
        </>
      )}
    </>
  );
}

function CalculatedPlan({ draft, saved, asksWeight, errors, onChange }: StepProps) {
  const calculated = usePlanPreview(profileInput({ ...draft, kcal: null }, saved, asksWeight), true);
  const kcal = useDebouncedValue(draft.kcal, KCAL_DELAY_MS);
  const typed = usePlanPreview(profileInput({ ...draft, kcal: kcal || null }, saved, asksWeight), Boolean(kcal));
  if (!calculated.data) return <p role="status" className="py-10 text-center text-sm text-muted-foreground">Calculando seu plano…</p>;
  const refused = typed.isError ? refusedFields(apiError(typed.error).fieldErrors)?.errors.kcal ?? UNREACHABLE : undefined;
  const error = draft.kcal === null ? undefined : errors.kcal ?? stepErrors(PLAN_STEP, draft).kcal ?? refused;
  return (
    <PlanStep
      plan={draft.kcal === null ? calculated.data : error ? undefined : typed.data}
      pending={draft.kcal === null ? calculated.isPlaceholderData : kcal !== draft.kcal || typed.isPlaceholderData}
      suggestedKcal={calculated.data.suggestedKcal}
      minimumApplied={calculated.data.minimumApplied}
      targetKg={draft.goal === 'MAINTAIN' ? null : toNumber(draft.target)}
      kcal={draft.kcal}
      error={error}
      onKcal={next => onChange({ kcal: next })}
    />
  );
}

type Editing = { saved: PhysicalProfile; trendKg: number | null };
/** What the steps begin with. The trend stands for the weight of who already has a plan, unless no weighing is left. */
const startOf = (editing: Editing | null, todayKg: number | null) => (editing && editing.trendKg !== null
  ? { saved: editing.saved, asksWeight: false, kg: editing.trendKg }
  : { saved: editing?.saved ?? null, asksWeight: true, kg: todayKg });

interface HealthOnboardingProps {
  open: boolean;
  /** The version of the profile that was read; 0 when there is none. */
  version: number;
  today: string;
  /** The weighing of today as it is now, which does not need to be typed again. Saving records the weight of the field. */
  todayKg: number | null;
  /** The profile to change and the trend its plan is made from, null when no weighing is left. Without it, these are the first steps. */
  editing?: Editing | null;
  submitLabel: string;
  onDismiss: () => void;
  onSaved: () => void;
}

/**
 * The first steps of Saúde: the body, the routine, the goal and the plan that the API calculates from them. Also how the
 * goals are changed later, from what is saved and without a weighing.
 */
export function HealthOnboarding({ open, version, today, todayKg, editing = null, submitLabel, onDismiss, onSaved }: HealthOnboardingProps) {
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const [step, setStep] = useState(0);
  /** Only what the person answered here: the rest follows the saved profile. */
  const [answers, setAnswers] = useState<Partial<ProfileDraft>>({});
  /** Null while nobody typed a weight: the field then follows the weighing of today. */
  const [typedWeight, setTypedWeight] = useState<string | null>(null);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const checkPlan = useCheckPlan();
  const save = useSaveHealthProfile();
  const returnFocus = useReturnFocus(open);
  const busy = checking || save.isPending;
  const { saved, asksWeight, kg } = startOf(editing, todayKg);
  const draft: ProfileDraft = { ...draftOf(saved), ...answers, weight: typedWeight ?? weightText(kg) };

  // A weight typed before an earlier closing may be older than the weighing of today, so each opening starts from that one
  // and from the calories calculated for it. The other answers of the first steps stay; a change of goals starts from what is saved.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setStep(0);
      setTypedWeight(null);
      setAnswers(current => (saved ? {} : { ...current, kcal: null }));
      setErrors({});
      setFailure(null);
    }
  }
  // The day turned with the steps open: the weight of yesterday is not the one of today.
  if (step > 0 && !draft.weight) setStep(0);

  const change = (patch: Partial<ProfileDraft>) => {
    setFailure(null);
    // In the first steps, calories typed for other answers do not fit the new ones. Who changes their goals keeps the last
    // choice: the calories saved by hand, the ones typed now or, with null, the suggestion.
    setAnswers(current => ({ ...current, ...(!saved && { kcal: null }), ...patch }));
    if (patch.weight !== undefined) setTypedWeight(patch.weight);
    setErrors(current => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in patch))));
  };
  const goTo = (next: number) => {
    setStep(next);
    setErrors({});
    setFailure(null);
    requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
  };
  const showErrors = (found: DraftErrors) => {
    setErrors(found);
    requestAnimationFrame(() => {
      const invalid = [...formRef.current?.querySelectorAll<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]') ?? []];
      invalid.forEach(shake);
      invalid.find(element => element.ariaInvalid === 'true')?.focus();
    });
  };
  const refuse = (error: unknown) => {
    const { fieldErrors, message } = apiError(error);
    const refused = refusedFields(fieldErrors);
    if (refused) {
      setStep(refused.step);
      setFailure(null);
      showErrors(refused.errors);
    } else setFailure(isWorkVersionConflict(error) ? CONFLICT : message ?? UNREACHABLE);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const found = stepErrors(step, draft);
    if (Object.keys(found).length) return showErrors(found);
    setFailure(null);
    if (step < PLAN_STEP - 1) return goTo(step + 1);
    if (step === PLAN_STEP) return save.mutate({ version, input: profileInput(draft, saved, asksWeight) }, { onSuccess: onSaved, onError: refuse });
    // The limits that depend on several answers are the API's, and so is the plan of the next step.
    setChecking(true);
    try {
      await checkPlan(profileInput({ ...draft, kcal: null }, saved, asksWeight));
      goTo(PLAN_STEP);
    } catch (error) {
      refuse(error);
    } finally {
      setChecking(false);
    }
  };

  const stepProps: StepProps = { draft, saved, asksWeight, errors, onChange: change };
  const submitText = () => {
    if (checking) return 'Calculando…';
    if (save.isPending) return 'Salvando…';
    return step === PLAN_STEP ? submitLabel : 'Continuar';
  };
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={next => { if (!next && !busy) onDismiss(); }}
      className="sm:max-w-md"
      title={<span ref={titleRef} tabIndex={-1} className="outline-none">{STEP_TITLES[step]}</span>}
      description={<span className="tabular-nums">{saved ? 'Perfil e metas' : 'Primeiros passos'} · {step + 1} de {STEP_TITLES.length}</span>}
      contentProps={{
        onOpenAutoFocus: event => { event.preventDefault(); titleRef.current?.focus({ preventScroll: true }); },
        onCloseAutoFocus: returnFocus,
        // Closing means "Agora não", so a stray click outside does not do it.
        onInteractOutside: event => event.preventDefault(),
      }}
      footer={<>
        {step === 0
          ? <Button type="button" variant="ghost" className={FOOTER_BUTTON} disabled={busy} onClick={onDismiss}>{saved ? 'Cancelar' : 'Agora não'}</Button>
          : <Button type="button" variant="ghost" className={FOOTER_BUTTON} disabled={busy} onClick={() => goTo(step - 1)}><ArrowLeft aria-hidden />Voltar</Button>}
        <Button type="submit" form={formId} className={FOOTER_BUTTON} disabled={busy}>{submitText()}</Button>
      </>}
    >
      <form ref={formRef} id={formId} onSubmit={submit} noValidate>
        <fieldset disabled={busy} className="flex min-w-0 flex-col gap-5 sm:min-h-[22rem]">
          <Progress value={((step + 1) / STEP_TITLES.length) * 100} aria-label="Progresso do preenchimento" className="h-1" />
          <WorkFeedback error={failure} message={failure ?? undefined} />
          {step === 0 && <AboutStep {...stepProps} today={today} />}
          {step === 1 && (
            <ChoiceField label="Quanto você se movimenta?" stacked value={draft.activityLevel} options={ACTIVITY_LEVELS} error={errors.activityLevel}
              onValue={activityLevel => change({ activityLevel })} />
          )}
          {step === 2 && <GoalStep {...stepProps} />}
          {step === PLAN_STEP && <CalculatedPlan {...stepProps} />}
        </fieldset>
      </form>
    </ResponsiveDialog>
  );
}
