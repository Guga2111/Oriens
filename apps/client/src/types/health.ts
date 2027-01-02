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

/** The id is unique within its source only. The thumbnail is null when nobody added a photo or the exercise was deleted. */
export type Exercise = Nullable<Schema<'HealthExerciseSummary'>, 'thumbnailUrl'>;
export type ExerciseRef = Pick<Exercise, 'source' | 'id'>;
export type Equipment = Exercise['equipment'];
export type ExerciseAttribution = Schema<'HealthExerciseAttribution'>;
export type CatalogExercise = Omit<Schema<'HealthCatalogExercise'>, 'attribution'> & { attribution: ExerciseAttribution };
/** Opens without a session until it expires; read the exercise again for a new one. */
export type ExercisePhoto = Schema<'HealthExercisePhoto'>;
export type PhotoPosition = 'START' | 'END';
export type CustomExercise = Omit<Nullable<Schema<'HealthCustomExercise'>, 'note' | 'link'>, 'startPhoto' | 'endPhoto'>
  & { startPhoto: ExercisePhoto | null; endPhoto: ExercisePhoto | null };
export type CustomExerciseInput = components['schemas']['HealthExerciseInput'];
/** `version` is 0 before the first note of a catalogue exercise. */
export type ExerciseNote = Nullable<Schema<'HealthExerciseNote'>, 'text'>;
export type ExerciseBest = Schema<'HealthExerciseBest'>;
export type ExerciseProgress = {
  exercise: Exercise;
  best: ExerciseBest | null;
  sessions: (Omit<Schema<'HealthExercisePoint'>, 'sets'> & { sets: Schema<'HealthSetPoint'>[] })[];
};

/** One day of the evolution. A null value is one that nobody recorded, never a zero; without a finished workout there is no volume. */
export type EvolutionPoint = {
  date: string;
  /** Of the weighing of that day. */
  weightKg: number | null;
  trendKg: number | null;
  intake: Intake;
  goalKcal: number | null;
  waterMl: number | null;
  volumeKg: number | null;
};
export type EvolutionSession = Schema<'HealthSessionPoint'>;
/** `equivalentSets` adds half a set for each one in which the muscle only helped. */
export type MuscleVolume = Schema<'HealthMuscleVolume'>;
/** `source` and `id` are of the exercise; the name inside `record` is the one it had that day. */
export type RecordPoint = Omit<Schema<'HealthRecordPoint'>, 'record'> & { record: WorkoutRecord };
export type HealthEvolution = {
  startDate: string;
  endDate: string;
  /** Every day of the period. */
  points: EvolutionPoint[];
  /** The goals that were in force, the oldest first. */
  goals: DailyGoal[];
  average: IntakeAverage;
  /** `changeKg` is null when the trend had not begun on the first day. */
  weight: { latest: HealthWeight | null; weeklyPace: WeeklyPace; changeKg: number | null };
  sessions: EvolutionSession[];
  muscles: MuscleVolume[];
  /** The most trained first. */
  exercises: ExerciseProgress[];
  records: RecordPoint[];
};
/** The latest weighing first. */
export type HealthWeightHistory = { startDate: string; endDate: string; weights: HealthWeight[]; latest: HealthWeight | null; weeklyPace: WeeklyPace };
export type HealthWeightEdit = components['schemas']['HealthWeightEdit'];

export type SetType = Schema<'HealthWorkoutSet'>['type'];
export type LastSet = Nullable<Schema<'HealthExerciseLastSet'>, 'rir'>;
export type LastSession = Omit<Schema<'HealthExerciseLastSession'>, 'sets'> & { sets: LastSet[] };

export type RoutineMode = Schema<'HealthRoutine'>['mode'];
export type RoutineExercise = Omit<Schema<'HealthRoutineExercise'>, 'exercise' | 'last' | 'note'>
  & { exercise: Exercise; last: LastSession | null; note: ExerciseNote };
/** `weekdays` are ISO days, 1 for Monday; empty in a rotation. */
export type RoutineWorkout = Omit<Nullable<Schema<'HealthRoutineWorkout'>, 'lastStartedAt'>, 'exercises'> & { exercises: RoutineExercise[] };
export type Routine = Omit<Schema<'HealthRoutine'>, 'next' | 'workouts'>
  & { next: Nullable<Schema<'HealthNextWorkout'>, 'day'> | null; workouts: RoutineWorkout[] };
export type RoutineInput = components['schemas']['HealthRoutineInput'];
export type RoutineTemplate = Omit<Schema<'HealthRoutineTemplate'>, 'workouts'> & {
  workouts: (Omit<Schema<'HealthRoutineTemplateWorkout'>, 'exercises'> & {
    exercises: (Omit<Schema<'HealthRoutineTemplateExercise'>, 'exercise'> & { exercise: Exercise })[];
  })[];
};

/** What a set achieved when it was done. `previousKg` is null only in a FIRST. */
export type SetRecord = Nullable<Schema<'HealthSetRecord'>, 'previousKg'>;
export type WorkoutSet = Omit<Nullable<Schema<'HealthWorkoutSet'>, 'weightKg' | 'reps' | 'rir' | 'estimatedOneRepMaxKg'>, 'record'>
  & { record: SetRecord | null };
export type SetValues = Pick<WorkoutSet, 'type' | 'weightKg' | 'reps' | 'rir' | 'done'>;
export type WorkoutTotals = Schema<'HealthWorkoutTotals'>;
/** `last` and `bestBefore` are from before the session; null when the exercise makes its debut in it. */
export type SessionExercise = Omit<Nullable<Schema<'HealthSessionExercise'>, 'repsMin' | 'repsMax'>, 'exercise' | 'note' | 'last' | 'bestBefore' | 'sets'>
  & { exercise: Exercise; note: ExerciseNote; last: LastSession | null; bestBefore: ExerciseBest | null; sets: WorkoutSet[] };
export type WorkoutSession = Omit<Nullable<Schema<'HealthWorkoutSession'>, 'routineId' | 'workoutId' | 'finishedAt'>, 'totals' | 'exercises'>
  & { totals: WorkoutTotals; exercises: SessionExercise[] };
export type SessionStart = components['schemas']['HealthWorkoutSessionInput'];
export type SessionEnd = { outcome: 'SAVED' | 'DISCARDED'; session: WorkoutSession | null };
export type WorkoutRecord = Omit<Schema<'HealthWorkoutRecord'>, 'record'> & { record: SetRecord };
export type SessionSummary = Omit<Schema<'HealthWorkoutSessionSummary'>, 'totals' | 'records'> & { totals: WorkoutTotals; records: WorkoutRecord[] };
export type SessionPage = Omit<Schema<'PageResponseHealthWorkoutSessionSummary'>, 'content'> & { content: SessionSummary[] };
export type ExercisePage = Omit<Schema<'PageResponseHealthExerciseSummary'>, 'content'> & { content: Exercise[] };

export type MealSlot = Schema<'HealthDietDayMeal'>['meal'];
export type MealStatus = Schema<'HealthDietDayMeal'>['status'];
export type FoodUnit = Schema<'HealthFood'>['unit'];
export type FoodPortion = Schema<'HealthFoodPortion'>;
/** The credit that the licence of a source demands, with its links. */
export type FoodCredit = Schema<'HealthFoodAttribution'>;
/** `nutrition` is of `baseAmount`. The id is unique within its source only. */
export type Food = Omit<Nullable<Schema<'HealthFood'>, 'brand' | 'barcode'>, 'nutrition' | 'portions'> & { nutrition: Nutrition; portions: FoodPortion[] };
/** `nutrition` is of one portion. */
export type CustomFood = Omit<Schema<'HealthCustomFood'>, 'nutrition'> & { nutrition: Nutrition };
export type CustomFoodInput = components['schemas']['HealthCustomFoodInput'];
export type NutritionInput = components['schemas']['HealthNutritionInput'];
/** Opens without a session until it expires; read the meal again for a new one. */
export type MealPhoto = Schema<'HealthMealPhoto'>;
/** `portions` are those of the food now: the one of the item may no longer be there. */
export type SavedMealItem = Omit<Nullable<Schema<'HealthSavedMealItem'>, 'brand' | 'portion' | 'portionAmount'>, 'nutrition' | 'baseNutrition' | 'portions'>
  & { nutrition: Nutrition; baseNutrition: Nutrition; portions: FoodPortion[] };
export type SavedMeal = Omit<Schema<'HealthSavedMeal'>, 'photo' | 'nutrition' | 'items' | 'attributions'>
  & { photo: MealPhoto | null; nutrition: Nutrition; items: SavedMealItem[]; attributions: FoodCredit[] };
export type SavedMealInput = components['schemas']['HealthSavedMealInput'];
export type SavedMealPage = Omit<Schema<'PageResponseHealthSavedMeal'>, 'content'> & { content: SavedMeal[] };
export type RecentFoods = { meals: SavedMeal[]; foods: Food[]; attributions: FoodCredit[] };
/** With `partial`, Open Food Facts did not answer and `notice` says so. */
export type FoodSearch = RecentFoods & { partial: boolean; notice: string | null };

/** A copy from when it was chosen. `originId` is null in a quick entry and when the person deleted the origin. */
export type DietItem = Omit<Nullable<Schema<'HealthDietItem'>, 'originId' | 'brand' | 'portion' | 'portionAmount'>, 'nutrition' | 'baseNutrition' | 'photo'>
  & { nutrition: Nutrition; baseNutrition: Nutrition; photo: MealPhoto | null };
export type DietSource = DietItem['source'];
export type DietItemInput = components['schemas']['HealthDietItemInput'];
export type DietMeal = Omit<Schema<'HealthDietDayMeal'>, 'intake' | 'items'> & { intake: Intake; items: DietItem[] };
/** `version` is the sum of those of the five meals. */
export type DietDay = {
  date: string;
  version: number;
  plan: Schema<'HealthDietDayPlan'> | null;
  goal: DailyGoal | null;
  intake: Intake;
  meals: DietMeal[];
  water: { totalMl: number | null; logs: WaterLog[] };
  attributions: FoodCredit[];
};
/** `weekdays` are ISO days, 1 for Monday. */
export type MealPlan = Omit<Schema<'HealthMealPlan'>, 'intake' | 'meals' | 'attributions'>
  & { intake: Intake; meals: { meal: MealSlot; endsAt: string; intake: Intake; items: DietItem[] }[]; attributions: FoodCredit[] };
export type MealPlanInput = components['schemas']['HealthMealPlanInput'];
