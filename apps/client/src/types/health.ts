import type { components } from '@/api/schema.gen';
import type { Schema } from '@/api/schema';

/** The contract has every field, null included; `N` names the ones that may be null. */
type Nullable<T, N extends keyof T> = Omit<T, N> & { [K in N]: T[K] | null };

export type HealthPlan = Nullable<Schema<'HealthPlan'>, 'weeksToTarget'>;
export type PhysicalProfile = Nullable<Schema<'HealthPhysicalProfile'>, 'targetWeightKg' | 'weeklyPaceKg' | 'manualKcal'>;
export type HealthProfile = Omit<Schema<'HealthProfile'>, 'profile' | 'plan'> & { profile: PhysicalProfile | null; plan: HealthPlan | null };
export type HealthProfileInput = components['schemas']['HealthProfileInput'];
export type Sex = PhysicalProfile['sex'];
export type ActivityLevel = PhysicalProfile['activityLevel'];
export type WeightGoal = PhysicalProfile['goal'];

export type HealthWeight = Nullable<Schema<'HealthWeight'>, 'note'>;
export type HealthWeightInput = components['schemas']['HealthWeightInput'];
export type HealthWeightPreview = Omit<Schema<'HealthWeightPreview'>, 'previous'> & { previous: HealthWeight | null };
export type WaterLog = Schema<'HealthWaterLog'>;

export type Nutrition = Nullable<Schema<'HealthNutrition'>, 'proteinG' | 'carbsG' | 'fatG' | 'fiberG'>;
export type Nutrient = Schema<'HealthIntake'>['missing'][number];
export type Intake = { nutrition: Nutrition | null; missing: Nutrient[] };
export type DailyGoal = Schema<'HealthDailyGoal'>;
export type DayWorkout = Omit<Schema<'HealthDayWorkout'>, 'totals'> & { totals: Schema<'HealthWorkoutTotals'> };
export type DayProgress = { [K in keyof Schema<'HealthDayProgress'>]: number | null };
/** One of the last 7 days. A null value is one that nobody recorded, never a zero. */
export type PulseDay = {
  date: string;
  intake: Intake;
  waterMl: number | null;
  trendKg: number | null;
  goal: DailyGoal | null;
  workouts: DayWorkout[];
  progress: DayProgress;
};
export type IntakeAverage = Intake & Pick<Schema<'HealthIntakeAverage'>, 'days' | 'loggedDays'>;
/** `day` is null in a rotation, which has no dates. */
export type NextWorkout = Nullable<Schema<'HealthNextWorkoutSummary'>, 'day'>;
export type MuscleRecovery = Omit<Schema<'HealthMuscleRecovery'>, 'session'> & { session: Schema<'HealthMuscleSessionLoad'> | null };
export type MuscleGroup = MuscleRecovery['muscle'];
export type RecoveryBand = MuscleRecovery['band'];
export type Recovery = { calculatedAt: string; muscles: MuscleRecovery[] };
export type WeeklyPace = Nullable<Schema<'HealthWeeklyPace'>, 'changeKg'>;
export type HealthSummary = {
  /** Today, in the product's time zone; the last of `days`. */
  date: string;
  days: PulseDay[];
  average: IntakeAverage;
  nextWorkout: NextWorkout | null;
  recovery: Recovery;
  latestWeight: HealthWeight | null;
  weeklyPace: WeeklyPace;
};
