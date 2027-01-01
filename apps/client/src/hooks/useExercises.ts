import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, subDays } from 'date-fns';
import { useAuth } from '@/context/AuthContext';
import { useCreationAttempt } from '@/hooks/useCreationAttempt';
import { healthKey, retryFailure, settle, useRefreshHealth } from '@/hooks/useHealth';
import { productDate, productNow } from '@/lib/product-time';
import { recordsOf } from '@/lib/workout';
import { exerciseService } from '@/services/workoutService';
import type { CustomExercise, CustomExerciseInput, Exercise, ExerciseRef, PhotoPosition } from '@/types/health';

const MINUTE = 60_000;
/** The catalogue does not change while the app is open; a link to a photo lasts 5 minutes. */
const libraryDefaults = { retry: retryFailure, staleTime: 4 * MINUTE, refetchInterval: false } as const;

/** The whole library, or what a search finds in it, also by the other names that an exercise has. */
export function useExerciseLibrary(query = '', enabled = true) {
  const { userId } = useAuth();
  return useQuery({
    ...libraryDefaults, queryKey: healthKey(userId, 'exercises', query), enabled: enabled && userId !== null, placeholderData: keepPreviousData,
    queryFn: ({ signal }) => exerciseService.all(query, signal),
  });
}

/** The record of each exercise trained in the last 12 months, by its key. */
export function useExerciseRecords() {
  const { userId } = useAuth();
  const today = productNow().date;
  return useQuery({
    ...libraryDefaults, queryKey: healthKey(userId, 'exercise-records', today), enabled: userId !== null, select: recordsOf,
    queryFn: ({ signal }) => exerciseService.progress(format(subDays(productDate(today), 365), 'yyyy-MM-dd'), today, signal),
  });
}

const customKey = (user: number | null, id: number) => healthKey(user, 'exercise', 'CUSTOM', id);
/** Animation, steps and credit of a catalogue exercise. */
function useCatalogExercise(exercise: Exercise | null) {
  const { userId } = useAuth();
  const id = exercise?.source === 'CATALOG' ? exercise.id : null;
  return useQuery({
    ...libraryDefaults, queryKey: healthKey(userId, 'exercise', 'CATALOG', id), enabled: userId !== null && id !== null,
    queryFn: ({ signal }) => exerciseService.catalog(id!, signal),
  });
}
/** Note and photos of an exercise of the person. Its links expire, so it is read again before that. */
function useCustomExercise(exercise: Exercise | null) {
  const { userId } = useAuth();
  const id = exercise?.source === 'CUSTOM' ? exercise.id : null;
  return useQuery({
    ...libraryDefaults, refetchInterval: 4 * MINUTE, queryKey: customKey(userId, id ?? 0), enabled: userId !== null && id !== null,
    queryFn: ({ signal }) => exerciseService.custom(id!, signal),
  });
}

/** The animation of the catalogue, or the photos of the person. Its links expire, so what fails is read again. */
export function useDemonstration(exercise: Exercise | null) {
  const catalog = useCatalogExercise(exercise);
  const custom = useCustomExercise(exercise);
  const query = exercise?.source === 'CUSTOM' ? custom : catalog;
  return { catalog: catalog.data ?? null, custom: custom.data ?? null, isPending: query.isPending, isError: query.isError, refetch: () => void query.refetch() };
}
export type Demonstration = ReturnType<typeof useDemonstration>;

export type PhotoChange = { position: PhotoPosition; photo: File | null };

/** Creates or edits an exercise of the person. The photos go one by one after it, each with the version of the last answer. */
export function useSaveExercise() {
  const { userId } = useAuth();
  const client = useQueryClient();
  const refresh = useRefreshHealth();
  const attempt = useCreationAttempt();
  const keep = (saved: CustomExercise) => client.setQueryData(customKey(userId, saved.id), saved);

  const save = useMutation({
    retry: false,
    mutationFn: async ({ known, input }: { known: CustomExercise | null; input: CustomExerciseInput }) => {
      if (known) return exerciseService.edit(known.id, known.version, input);
      try {
        const { body, key } = attempt.prepare(input);
        const saved = await exerciseService.create(body, key);
        attempt.reset();
        return saved;
      } catch (error) {
        settle(attempt, error);
        throw error;
      }
    },
    onSuccess: keep,
  });
  const photo = useMutation({
    retry: false,
    mutationFn: ({ exercise, change }: { exercise: CustomExercise; change: PhotoChange }) => (change.photo
      ? exerciseService.putPhoto(exercise.id, exercise.version, change.position, change.photo)
      : exerciseService.removePhoto(exercise.id, exercise.version, change.position)),
    onSuccess: keep,
  });
  return {
    save, photo, refresh,
    /** The answer was lost: only the same request again tells whether the exercise exists. */
    uncertain: attempt.uncertain,
    /** Another name or muscle is another exercise. */
    change: () => { attempt.reset(); save.reset(); },
  };
}

export function useReadCustomExercise() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return (id: number) => client.fetchQuery({ queryKey: customKey(userId, id), staleTime: 0, queryFn: ({ signal }) => exerciseService.custom(id, signal) });
}

export function useSaveNote() {
  const refresh = useRefreshHealth();
  return useMutation({
    retry: false,
    mutationFn: ({ exercise, version, note }: { exercise: ExerciseRef; version: number; note: string }) =>
      exerciseService.annotate(exercise, version, note.trim() || null),
    onSettled: () => { void refresh(); },
  });
}

/** Reads again what is on screen, for new links to the photos of the person. */
export function useRenewLinks() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return () => void client.invalidateQueries({ queryKey: healthKey(userId) }, { cancelRefetch: false });
}
