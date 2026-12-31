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
  AGE_YEARS, EMPTY_DRAFT, PLAN_STEP, STEP_TITLES, ageOn, draftPace, paceOptions, profileInput, refusedFields, stepErrors,
  type DraftErrors, type ProfileDraft,
} from '@/lib/health-profile';
import { shake } from '@/lib/motion';
import { isWorkVersionConflict } from '@/lib/work-form';
import type { Sex } from '@/types/health';

const KCAL_DELAY_MS = 350;
const SEXES: ChoiceOption<Sex>[] = [
  { value: 'FEMALE', label: 'Feminino', icon: GenderFemaleIcon, tone: '[&_svg]:text-label-pink-dot data-[state=on]:border-label-pink-dot data-[state=on]:bg-label-pink data-[state=on]:text-label-pink-foreground data-[state=on]:hover:bg-label-pink data-[state=on]:hover:text-label-pink-foreground' },
  { value: 'MALE', label: 'Masculino', icon: GenderMaleIcon, tone: '[&_svg]:text-label-blue-dot data-[state=on]:border-label-blue-dot data-[state=on]:bg-label-blue data-[state=on]:text-label-blue-foreground data-[state=on]:hover:bg-label-blue data-[state=on]:hover:text-label-blue-foreground' },
];
const CONFLICT = 'Seu perfil mudou desde que esta tela abriu. O que você digitou continua aqui: salve de novo para usar estes dados.';
const UNREACHABLE = 'Não foi possível falar com o Oriens. O que você digitou continua aqui: tente de novo.';

type StepProps = { draft: ProfileDraft; errors: DraftErrors; onChange: (patch: Partial<ProfileDraft>) => void };

function AboutStep({ draft, errors, onChange, today }: StepProps & { today: string }) {
  const year = Number(today.slice(0, 4));
  return (
    <>
      <ChoiceField label="Sexo" hint="Entra só na fórmula do gasto de calorias." value={draft.sex} options={SEXES} error={errors.sex} onValue={sex => onChange({ sex })} />
      <DateWheel label="Data de nascimento" value={draft.birthDate} years={{ from: year - AGE_YEARS.max, to: year - AGE_YEARS.min }}
        summary={draft.birthDate && `${ageOn(draft.birthDate, today)} anos`} error={errors.birthDate} onValue={birthDate => onChange({ birthDate })} />
      <div className="grid grid-cols-2 gap-4">
        <NumberField label="Altura" unit="cm" inputMode="numeric" placeholder="175" value={draft.height} error={errors.height} onValue={height => onChange({ height })} />
        <NumberField label="Peso de hoje" unit="kg" inputMode="decimal" placeholder="80,5" value={draft.weight} error={errors.weight} onValue={weight => onChange({ weight })} />
      </div>
    </>
  );
}

function GoalStep({ draft, errors, onChange }: StepProps) {
  const kg = toNumber(draft.weight);
  return (
    <>
      <ChoiceField label="O que você quer fazer com o peso?" value={draft.goal} options={WEIGHT_GOALS} error={errors.goal}
        onValue={goal => onChange({ goal, target: '', pace: EMPTY_DRAFT.pace })} />
      {draft.goal && draft.goal !== 'MAINTAIN' && (
        <>
          <NumberField label="Peso desejado" unit="kg" inputMode="decimal" hint={`Hoje: ${formatTyped(kg)} kg`} value={draft.target} error={errors.target} onValue={target => onChange({ target })} />
          <ChoiceField label="Ritmo por semana" value={String(draftPace(draft))} hint="Um ritmo menor é mais fácil de manter." error={errors.pace}
            options={paceOptions(draft.goal, kg).map(pace => ({ value: String(pace), label: `${formatPace(pace)} kg` }))}
            onValue={pace => onChange({ pace: Number(pace) })} />
        </>
      )}
    </>
  );
}

function CalculatedPlan({ draft, errors, onChange }: StepProps) {
  const calculated = usePlanPreview(profileInput({ ...draft, kcal: null }), true);
  const kcal = useDebouncedValue(draft.kcal, KCAL_DELAY_MS);
  const typed = usePlanPreview(profileInput({ ...draft, kcal: kcal || null }), Boolean(kcal));
  if (!calculated.data) return <p role="status" className="py-10 text-center text-sm text-muted-foreground">Calculando seu plano…</p>;
  const refused = typed.isError ? refusedFields(apiError(typed.error).fieldErrors)?.errors.kcal ?? UNREACHABLE : undefined;
  const error = draft.kcal === null ? undefined : errors.kcal ?? stepErrors(PLAN_STEP, draft).kcal ?? refused;
  return (
    <PlanStep
      plan={draft.kcal === null ? calculated.data : error ? undefined : typed.data}
      pending={draft.kcal !== null && (kcal !== draft.kcal || typed.isPlaceholderData)}
      suggestedKcal={calculated.data.suggestedKcal}
      minimumApplied={calculated.data.minimumApplied}
      targetKg={draft.goal === 'MAINTAIN' ? null : toNumber(draft.target)}
      kcal={draft.kcal}
      error={error}
      onKcal={next => onChange({ kcal: next })}
    />
  );
}

interface HealthOnboardingProps {
  open: boolean;
  /** The version of the profile that was read; 0 when there is none. */
  version: number;
  today: string;
  /** The weighing of today as it is now, which does not need to be typed again. Saving records the weight of the field. */
  todayKg: number | null;
  submitLabel: string;
  onDismiss: () => void;
  onSaved: () => void;
}

/** The first steps of Saúde: the body, the routine, the goal and the plan that the API calculates from them. */
export function HealthOnboarding({ open, version, today, todayKg, submitLabel, onDismiss, onSaved }: HealthOnboardingProps) {
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<ProfileDraft>(EMPTY_DRAFT);
  /** Null while nobody typed a weight: the field then follows the weighing of today. */
  const [typedWeight, setTypedWeight] = useState<string | null>(null);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const checkPlan = useCheckPlan();
  const save = useSaveHealthProfile();
  const returnFocus = useReturnFocus(open);
  const busy = checking || save.isPending;
  const draft = { ...answers, weight: typedWeight ?? (todayKg === null ? '' : formatTyped(todayKg)) };

  // A weight typed before an earlier closing may be older than the weighing of today, so each opening starts from that one
  // and from the calories calculated for it. The other answers stay.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setStep(0);
      setTypedWeight(null);
      setAnswers(current => ({ ...current, kcal: null }));
      setErrors({});
      setFailure(null);
    }
  }
  // The day turned with the steps open: the weight of yesterday is not the one of today.
  if (step > 0 && !draft.weight) setStep(0);

  const change = (patch: Partial<ProfileDraft>) => {
    setFailure(null);
    // Calories typed for other answers do not fit the new ones.
    setAnswers(current => ({ ...current, kcal: null, ...patch }));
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
    if (step === PLAN_STEP) return save.mutate({ version, input: profileInput(draft) }, { onSuccess: onSaved, onError: refuse });
    // The limits that depend on several answers are the API's, and so is the plan of the next step.
    setChecking(true);
    try {
      await checkPlan(profileInput({ ...draft, kcal: null }));
      goTo(PLAN_STEP);
    } catch (error) {
      refuse(error);
    } finally {
      setChecking(false);
    }
  };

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
      description={<span className="tabular-nums">Primeiros passos · {step + 1} de {STEP_TITLES.length}</span>}
      contentProps={{
        onOpenAutoFocus: event => { event.preventDefault(); titleRef.current?.focus({ preventScroll: true }); },
        onCloseAutoFocus: returnFocus,
        // Closing means "Agora não", so a stray click outside does not do it.
        onInteractOutside: event => event.preventDefault(),
      }}
      footer={<>
        {step === 0
          ? <Button type="button" variant="ghost" disabled={busy} onClick={onDismiss}>Agora não</Button>
          : <Button type="button" variant="ghost" disabled={busy} onClick={() => goTo(step - 1)}><ArrowLeft aria-hidden />Voltar</Button>}
        <Button type="submit" form={formId} disabled={busy}>{submitText()}</Button>
      </>}
    >
      <form ref={formRef} id={formId} onSubmit={submit} noValidate>
        <fieldset disabled={busy} className="flex min-w-0 flex-col gap-5 sm:min-h-[22rem]">
          <Progress value={((step + 1) / STEP_TITLES.length) * 100} aria-label="Progresso do preenchimento" className="h-1" />
          <WorkFeedback error={failure} message={failure ?? undefined} />
          {step === 0 && <AboutStep draft={draft} errors={errors} onChange={change} today={today} />}
          {step === 1 && (
            <ChoiceField label="Quanto você se movimenta?" stacked value={draft.activityLevel} options={ACTIVITY_LEVELS} error={errors.activityLevel}
              onValue={activityLevel => change({ activityLevel })} />
          )}
          {step === 2 && <GoalStep draft={draft} errors={errors} onChange={change} />}
          {step === PLAN_STEP && <CalculatedPlan draft={draft} errors={errors} onChange={change} />}
        </fieldset>
      </form>
    </ResponsiveDialog>
  );
}
