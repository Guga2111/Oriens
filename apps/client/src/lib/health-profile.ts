import type { ApiFieldError } from '@/lib/api-error';
import { formatTyped, toNumber } from '@/lib/health';
import type { ActivityLevel, HealthProfileInput, PhysicalProfile, Sex, WeightGoal } from '@/types/health';

/** What the first steps ask, as the person typed it. It lives in memory only. */
export type ProfileDraft = {
  sex: Sex | '';
  /** `yyyy-MM-dd`, empty until the person chooses. */
  birthDate: string;
  height: string;
  weight: string;
  activityLevel: ActivityLevel | '';
  goal: WeightGoal | '';
  target: string;
  pace: number;
  /** Null follows the calculated calories. */
  kcal: string | null;
};
export type DraftErrors = Partial<Record<keyof ProfileDraft, string>>;

export const EMPTY_DRAFT: ProfileDraft = {
  sex: '', birthDate: '', height: '', weight: '', activityLevel: '', goal: '', target: '', pace: 0.25, kcal: null,
};
/** The answers that are saved, or none. The weight is not one of them: it comes from the weighings. */
export const draftOf = (saved: PhysicalProfile | null): ProfileDraft => (saved === null ? EMPTY_DRAFT : {
  sex: saved.sex, birthDate: saved.birthDate, height: String(saved.heightCm), weight: '', activityLevel: saved.activityLevel, goal: saved.goal,
  target: saved.targetWeightKg === null ? '' : formatTyped(saved.targetWeightKg),
  pace: saved.weeklyPaceKg ?? EMPTY_DRAFT.pace,
  kcal: saved.manualKcal === null ? null : String(saved.manualKcal),
});
export const STEP_TITLES = ['Sobre você', 'Sua rotina', 'Seu objetivo', 'Seu plano'] as const;
export const PLAN_STEP = STEP_TITLES.length - 1;
/** The oldest and the youngest year of birth that the wheel offers; the API checks the exact age. */
export const AGE_YEARS = { min: 18, max: 100 };
const MAX_WEEKLY_SHARE = 0.01;

const inRange = (value: number, min: number, max: number) => value >= min && value <= max;

/** Whole years on a day: a birthday still to come this year does not count. */
export const ageOn = (birthDate: string, today: string) =>
  Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (today.slice(5) < birthDate.slice(5) ? 1 : 0);

/** The weekly paces to offer, up to 1% of the weight, which is the most that the API takes, and the one already saved. */
export function paceOptions(goal: WeightGoal | '', weightKg: number, saved?: PhysicalProfile | null): number[] {
  const paces = (goal === 'GAIN' ? [0.1, 0.25, 0.5] : [0.25, 0.5, 0.75]).filter(pace => pace <= weightKg * MAX_WEEKLY_SHARE);
  const kept = saved?.goal === goal ? saved.weeklyPaceKg : null;
  return kept === null || paces.includes(kept) ? paces : [...paces, kept].sort((a, b) => a - b);
}

/** The chosen pace, or the slowest one when the weight no longer allows it. */
export function draftPace(draft: ProfileDraft, saved?: PhysicalProfile | null): number {
  const options = paceOptions(draft.goal, toNumber(draft.weight), saved);
  return options.includes(draft.pace) ? draft.pace : options[0];
}

/** What can be told before asking the API, which checks the limits that depend on more than one answer. */
export function stepErrors(step: number, draft: ProfileDraft): DraftErrors {
  const errors: DraftErrors[] = [
    {
      sex: draft.sex ? undefined : 'Escolha uma opção.',
      birthDate: draft.birthDate ? undefined : 'Role para escolher o dia, o mês e o ano.',
      height: inRange(toNumber(draft.height), 120, 230) ? undefined : 'Informe a altura em cm, como 175.',
      weight: inRange(toNumber(draft.weight), 30, 250) ? undefined : 'Informe o peso em kg, como 80,5.',
    },
    { activityLevel: draft.activityLevel ? undefined : 'Escolha a opção mais próxima.' },
    {
      goal: draft.goal ? undefined : 'Escolha um objetivo.',
      target: !draft.goal || draft.goal === 'MAINTAIN' || inRange(toNumber(draft.target), 30, 250)
        ? undefined : 'Informe o peso que quer alcançar.',
    },
    { kcal: draft.kcal === '' ? 'Informe as calorias por dia.' : undefined },
  ];
  return Object.fromEntries(Object.entries(errors[step]).filter(([, message]) => message));
}

/**
 * The request of a draft whose steps are complete. The weight goes as a weighing of today only when it was asked: who is
 * changing their goals has the trend there, which the API already knows.
 */
export function profileInput(draft: ProfileDraft, saved: PhysicalProfile | null = null, asksWeight = !saved): HealthProfileInput {
  const { sex, activityLevel, goal } = draft;
  if (!sex || !activityLevel || !goal) throw new Error('The draft is incomplete');
  return {
    sex, activityLevel, goal,
    birthDate: draft.birthDate,
    heightCm: Math.round(toNumber(draft.height)),
    ...(asksWeight && { weightKg: toNumber(draft.weight) }),
    ...(goal !== 'MAINTAIN' && { targetWeightKg: toNumber(draft.target), weeklyPaceKg: draftPace(draft, saved) }),
    ...(draft.kcal !== null && { manualKcal: Number(draft.kcal) }),
  };
}

const DRAFT_FIELDS: Record<string, { field: keyof ProfileDraft; step: number }> = {
  sex: { field: 'sex', step: 0 }, birthDate: { field: 'birthDate', step: 0 }, heightCm: { field: 'height', step: 0 },
  weightKg: { field: 'weight', step: 0 }, activityLevel: { field: 'activityLevel', step: 1 }, goal: { field: 'goal', step: 2 },
  targetWeightKg: { field: 'target', step: 2 }, weeklyPaceKg: { field: 'pace', step: 2 }, manualKcal: { field: 'kcal', step: 3 },
};

/** The refusal of the API on the fields of the draft, and the first step that has one; null when it names no field of it. */
export function refusedFields(fieldErrors: ApiFieldError[]): { step: number; errors: DraftErrors } | null {
  const known = fieldErrors.filter(({ field }) => field in DRAFT_FIELDS);
  if (!known.length) return null;
  return {
    step: Math.min(...known.map(({ field }) => DRAFT_FIELDS[field].step)),
    errors: Object.fromEntries(known.map(({ field, message }) => [DRAFT_FIELDS[field].field, message])),
  };
}
