import api from './api';
import type {
  CatalogExercise, CustomExercise, CustomExerciseInput, ExerciseNote, ExercisePage, ExerciseProgress, ExerciseRef, PhotoPosition, Recovery,
  Routine, RoutineInput, RoutineTemplate, SessionEnd, SessionPage, SessionStart, SetValues, WorkoutSession, WorkoutSet,
} from '@/types/health';

const EXERCISES = '/health/exercises';
const CUSTOM = `${EXERCISES}/custom`;
const ROUTINES = '/health/workouts/routines';
const SESSIONS = '/health/workouts/sessions';
/** The most the API gives at once. */
const PAGE_SIZE = 100;

const ifMatch = (version: number) => ({ headers: { 'If-Match': `"${version}"` } });
const once = (key: string) => ({ headers: { 'Idempotency-Key': key } });
const refOf = ({ source, id }: ExerciseRef): ExerciseRef => ({ source, id });

/** The address of an image that the API names relative to its own base. */
export const mediaUrl = (path: string) => `${import.meta.env.VITE_API_BASE_URL ?? ''}${path}`;

export const exerciseService = {
  /** The whole library, the catalogue and the exercises of the account, by name. */
  all: async (q: string, signal?: AbortSignal) => {
    const read = async (page: number) =>
      (await api.get<ExercisePage>(EXERCISES, { params: { ...(q && { q }), page, size: PAGE_SIZE }, signal })).data;
    const first = await read(0);
    const others = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) => read(index + 1)));
    return [first, ...others].flatMap(page => page.content);
  },
  catalog: async (id: number, signal?: AbortSignal): Promise<CatalogExercise> => (await api.get<CatalogExercise>(`${EXERCISES}/catalog/${id}`, { signal })).data,
  custom: async (id: number, signal?: AbortSignal): Promise<CustomExercise> => (await api.get<CustomExercise>(`${CUSTOM}/${id}`, { signal })).data,
  /** The best of each exercise trained in the period. */
  progress: async (startDate: string, endDate: string, signal?: AbortSignal): Promise<ExerciseProgress[]> =>
    (await api.get<{ exercises: ExerciseProgress[] }>('/health/evolution', { params: { startDate, endDate }, signal })).data.exercises,
  create: async (body: CustomExerciseInput, key: string): Promise<CustomExercise> => (await api.post<CustomExercise>(CUSTOM, body, once(key))).data,
  edit: async (id: number, version: number, body: CustomExerciseInput): Promise<CustomExercise> =>
    (await api.put<CustomExercise>(`${CUSTOM}/${id}`, body, ifMatch(version))).data,
  putPhoto: async (id: number, version: number, position: PhotoPosition, photo: File): Promise<CustomExercise> => {
    const body = new FormData();
    body.append('file', photo);
    return (await api.put<CustomExercise>(`${CUSTOM}/${id}/photos/${position}`, body, ifMatch(version))).data;
  },
  removePhoto: async (id: number, version: number, position: PhotoPosition): Promise<CustomExercise> =>
    (await api.delete<CustomExercise>(`${CUSTOM}/${id}/photos/${position}`, ifMatch(version))).data,
  /** The fixed note, the same in every routine and session. */
  annotate: async ({ source, id }: ExerciseRef, version: number, note: string | null): Promise<ExerciseNote> =>
    (await api.put<ExerciseNote>(`${EXERCISES}/${source.toLowerCase()}/${id}/note`, { note }, ifMatch(version))).data,
};

export const routineService = {
  list: async (signal?: AbortSignal): Promise<Routine[]> => (await api.get<Routine[]>(ROUTINES, { signal })).data,
  templates: async (signal?: AbortSignal): Promise<RoutineTemplate[]> =>
    (await api.get<RoutineTemplate[]>('/health/workouts/routine-templates', { signal })).data,
  create: async (body: RoutineInput, key: string): Promise<Routine> => (await api.post<Routine>(ROUTINES, body, once(key))).data,
  edit: async (id: number, version: number, body: RoutineInput): Promise<Routine> => (await api.put<Routine>(`${ROUTINES}/${id}`, body, ifMatch(version))).data,
  remove: async (id: number, version: number): Promise<void> => { await api.delete(`${ROUTINES}/${id}`, ifMatch(version)); },
  activate: async (id: number): Promise<Routine> => (await api.put<Routine>(`${ROUTINES}/${id}/activation`)).data,
};

export const sessionService = {
  recovery: async (signal?: AbortSignal): Promise<Recovery> => (await api.get<Recovery>('/health/workouts/recovery', { signal })).data,
  history: async (page: number, signal?: AbortSignal): Promise<SessionPage> =>
    (await api.get<SessionPage>(SESSIONS, { params: { page, size: 10 }, signal })).data,
  /** Null when no workout is under way. */
  current: async (signal?: AbortSignal): Promise<WorkoutSession | null> =>
    (await api.get<{ session: WorkoutSession | null }>(`${SESSIONS}/current`, { signal })).data.session,
  get: async (id: number, signal?: AbortSignal): Promise<WorkoutSession> => (await api.get<WorkoutSession>(`${SESSIONS}/${id}`, { signal })).data,
  start: async (body: SessionStart, key: string): Promise<WorkoutSession> => (await api.post<WorkoutSession>(SESSIONS, body, once(key))).data,
  finish: async (id: number, version: number): Promise<SessionEnd> => (await api.post<SessionEnd>(`${SESSIONS}/${id}/finish`, undefined, ifMatch(version))).data,
  addExercises: async (id: number, exercises: ExerciseRef[], key: string): Promise<WorkoutSession> =>
    (await api.post<WorkoutSession>(`${SESSIONS}/${id}/exercises`, { exercises: exercises.map(refOf) }, once(key))).data,
  swapExercise: async (id: number, version: number, exerciseId: number, exercise: ExerciseRef): Promise<WorkoutSession> =>
    (await api.put<WorkoutSession>(`${SESSIONS}/${id}/exercises/${exerciseId}`, { exercise: refOf(exercise) }, ifMatch(version))).data,
  removeExercise: async (id: number, version: number, exerciseId: number): Promise<WorkoutSession> =>
    (await api.delete<WorkoutSession>(`${SESSIONS}/${id}/exercises/${exerciseId}`, ifMatch(version))).data,
  addSet: async (id: number, exerciseId: number, body: SetValues, key: string): Promise<WorkoutSet> =>
    (await api.post<WorkoutSet>(`${SESSIONS}/${id}/exercises/${exerciseId}/sets`, body, once(key))).data,
  /** The whole set with its own version; what is already saved answers the same, without a conflict. */
  saveSet: async (id: number, setId: number, version: number, body: SetValues): Promise<WorkoutSet> =>
    (await api.put<WorkoutSet>(`${SESSIONS}/${id}/sets/${setId}`, body, ifMatch(version))).data,
  removeSet: async (id: number, setId: number, version: number): Promise<void> => { await api.delete(`${SESSIONS}/${id}/sets/${setId}`, ifMatch(version)); },
};
