import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  keepPreviousData, queryOptions, replaceEqualDeep, useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient,
} from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useNavigate } from 'react-router';
import { UNDO_TOAST_MS, toast } from '@/components/ui/sonner';
import { useAuth } from '@/context/AuthContext';
import { useCreationAttempt } from '@/hooks/useCreationAttempt';
import { healthKey, retryFailure, settle, summaryKey, useRefreshHealth, writeError } from '@/hooks/useHealth';
import { apiError } from '@/lib/api-error';
import { liveSession, openLiveSession } from '@/lib/live-session';
import { SetSaver } from '@/lib/set-saver';
import { LIVE_PATH, newestSession } from '@/lib/workout';
import { exerciseService, sessionService } from '@/services/workoutService';
import type { ExerciseRef, SessionExercise, SetValues, WorkoutSession, WorkoutSet } from '@/types/health';

const statusOf = (error: unknown) => (isAxiosError(error) ? error.response?.status : undefined);
export const isNotFound = (error: unknown) => statusOf(error) === 404;
export const isConflict = (error: unknown) => statusOf(error) === 409;

const sessionKey = (user: number | null, id: number) => healthKey(user, 'workout-session', id);
const currentKey = (user: number | null) => healthKey(user, 'workout-session', 'current');

export const sessionOptions = (user: number | null, id: number) => queryOptions({
  queryKey: sessionKey(user, id),
  retry: retryFailure,
  structuralSharing: (known: unknown, incoming: unknown) =>
    replaceEqualDeep(known, newestSession(known as WorkoutSession | undefined, incoming as WorkoutSession)),
  queryFn: ({ signal }) => sessionService.get(id, signal),
});
export const currentSessionOptions = (user: number | null) => queryOptions({
  queryKey: currentKey(user),
  retry: retryFailure,
  queryFn: ({ signal }) => sessionService.current(signal),
});

export function useWorkoutSession(id: number) {
  const { userId } = useAuth();
  return useQuery({ ...sessionOptions(userId, id), enabled: userId !== null && id > 0 });
}

/**
 * The session for a screen that also shows what is pending. A set leaves the queue and enters the cache at once, but the
 * parent hears of the cache a moment later: read from there, the set would flash back to what it was.
 */
export const useFreshSession = (session: WorkoutSession) => useWorkoutSession(session.id).data ?? session;

/** The workout under way, null without one. */
export function useCurrentSession() {
  const { userId } = useAuth();
  return useQuery({ ...currentSessionOptions(userId), enabled: userId !== null });
}

/** With the sets already done in the workout under way, so it is asked again each time it opens. */
export function useRecovery(enabled: boolean) {
  const { userId } = useAuth();
  return useQuery({
    staleTime: 0,
    queryKey: healthKey(userId, 'recovery'), enabled: enabled && userId !== null, retry: retryFailure, placeholderData: keepPreviousData,
    queryFn: ({ signal }) => sessionService.recovery(signal),
  });
}

export function useSessionHistory() {
  const { userId } = useAuth();
  return useInfiniteQuery({
    queryKey: healthKey(userId, 'workout-history'), enabled: userId !== null, retry: retryFailure, initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => sessionService.history(pageParam, signal),
    getNextPageParam: page => (page.last ? undefined : page.number + 1),
  });
}

/**
 * Puts a session, or a change in it, in the cache. A read under way began before the change and could bring the old
 * state back, so it is dropped and asked again.
 */
export function writeSession(client: QueryClient, user: number | null, id: number, change: (known: WorkoutSession | undefined) => WorkoutSession | undefined) {
  const queryKey = sessionKey(user, id);
  const reading = client.isFetching({ queryKey, exact: true }) > 0;
  void client.cancelQueries({ queryKey, exact: true });
  client.setQueryData<WorkoutSession>(queryKey, known => {
    const next = change(known);
    return next && newestSession(known, next);
  });
  if (reading) void client.invalidateQueries({ queryKey, exact: true });
}

const withSets = (id: number, change: (sets: WorkoutSet[]) => WorkoutSet[]) => (session: WorkoutSession | undefined) => session && ({
  ...session, exercises: session.exercises.map(exercise => (exercise.id === id ? { ...exercise, sets: change(exercise.sets) } : exercise)),
});
const withSet = (set: WorkoutSet) => (session: WorkoutSession | undefined) => session && ({
  ...session, exercises: session.exercises.map(exercise => ({ ...exercise, sets: exercise.sets.map(known => (known.id === set.id ? set : known)) })),
});

/**
 * After a correction or a removal, which may give or take the record of other sets. In a finished workout it also changes
 * the history, the records and the Resumo; in the one under way the other screens are read again on leaving.
 */
const refreshAround = (client: QueryClient, user: number | null, id: number) => {
  const finished = client.getQueryData<WorkoutSession>(sessionKey(user, id))?.status === 'FINISHED';
  return finished ? client.invalidateQueries({ queryKey: healthKey(user) }) : client.invalidateQueries({ queryKey: sessionKey(user, id), exact: true });
};

function createSaver(client: QueryClient, user: number | null, id: number) {
  return new SetSaver({
    send: (setId, version, values) => sessionService.saveSet(id, setId, version, values),
    reread: async setId => {
      try {
        const session = await sessionService.get(id);
        writeSession(client, user, id, () => session);
        return session.exercises.flatMap(exercise => exercise.sets).find(set => set.id === setId);
      } catch (error) {
        if (!isNotFound(error)) throw error;
        void client.invalidateQueries({ queryKey: sessionKey(user, id), exact: true });
        return undefined;
      }
    },
    onSaved: (set, { marked, corrected }) => {
      writeSession(client, user, id, withSet(set));
      const screen = openLiveSession(user, id)?.onMarked;
      if (marked) screen?.(set);
      if (corrected) void refreshAround(client, user, id);
      // Saved after the person left the workout, when the Resumo may have been read already.
      if (!screen) void client.invalidateQueries({ queryKey: summaryKey(user) });
    },
    onGone: () => toast.error('Uma série que você editou não existe mais: ela foi tirada do treino em outro lugar.'),
  });
}

/** Reaches what this tab keeps of any workout, as before opening it on one exercise. */
export function useLiveOf() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return (id: number) => liveSession(userId, id, () => createSaver(client, userId, id));
}

/** What this tab keeps of the workout: unsaved sets, exercise on screen and rest. */
export function useLiveSession(id: number, onMarked?: (set: WorkoutSet) => void) {
  const live = useLiveOf()(id);
  useEffect(() => {
    if (!onMarked) return;
    live.onMarked = onMarked;
    return () => { live.onMarked = null; };
  }, [live, onMarked]);

  const pending = useSyncExternalStore(live.saver.subscribe, live.saver.getSnapshot);
  const state = useSyncExternalStore(live.subscribe, live.getSnapshot);
  return { live, pending, ...state };
}

/** Adding, swapping and taking out exercises, which change the session and never the routine. */
export function useSessionExercises(session: WorkoutSession) {
  const { userId } = useAuth();
  const client = useQueryClient();
  const attempt = useCreationAttempt();
  const store = (next: WorkoutSession) => writeSession(client, userId, session.id, () => next);
  /** The version that is there now, as another change of this tab may have just answered. */
  const version = () => client.getQueryData<WorkoutSession>(sessionKey(userId, session.id))?.version ?? session.version;
  const onError = (error: unknown) => { if (isConflict(error) || isNotFound(error)) void client.invalidateQueries({ queryKey: sessionKey(userId, session.id), exact: true }); };

  const add = useMutation({
    retry: false,
    mutationFn: async (exercises: ExerciseRef[]) => {
      try {
        const { body, key } = attempt.prepare(exercises.map(({ source, id }) => ({ source, id })));
        const next = await sessionService.addExercises(session.id, body, key);
        attempt.reset();
        return next;
      } catch (error) {
        settle(attempt, error);
        throw error;
      }
    },
    onSuccess: store, onError,
  });
  const swap = useMutation({
    retry: false, onSuccess: store, onError,
    mutationFn: ({ from, to }: { from: number; to: ExerciseRef }) => sessionService.swapExercise(session.id, version(), from, to),
  });
  const remove = useMutation({
    retry: false, onSuccess: store, onError,
    mutationFn: (exerciseId: number) => sessionService.removeExercise(session.id, version(), exerciseId),
  });
  return { add, swap, remove, /** Another choice is another intention, with a key of its own. */ changeChoice: () => { attempt.reset(); add.reset(); } };
}

/** Adds and takes out sets of one exercise. */
export function useSessionSets(sessionId: number, exerciseId: number) {
  const { userId } = useAuth();
  const client = useQueryClient();
  const attempt = useCreationAttempt();
  const liveOf = useLiveOf();
  const reread = () => client.invalidateQueries({ queryKey: sessionKey(userId, sessionId), exact: true });
  const add = useMutation({
    retry: false,
    mutationFn: async (values: SetValues) => {
      try {
        const { body, key } = attempt.prepare(values);
        const added = await sessionService.addSet(sessionId, exerciseId, body, key);
        attempt.reset();
        return added;
      } catch (error) {
        settle(attempt, error);
        throw error;
      }
    },
    onSuccess: added => {
      writeSession(client, userId, sessionId, withSets(exerciseId, sets => (sets.some(set => set.id === added.id) ? sets : [...sets, added])));
      if (added.done) void reread();
    },
    onError: error => {
      toast.error(writeError(error, 'Não foi possível confirmar a série nova. Tente de novo: ela não entra duas vezes.'));
      if (isNotFound(error)) void reread();
    },
  });
  const remove = useMutation({
    retry: false,
    mutationFn: async (set: WorkoutSet) => {
      const { saver } = liveOf(sessionId);
      await saver.idle(set.id);
      const known = client.getQueryData<WorkoutSession>(sessionKey(userId, sessionId))?.exercises.flatMap(({ sets }) => sets).find(({ id }) => id === set.id);
      try {
        await sessionService.removeSet(sessionId, set.id, (known ?? set).version);
      } catch (error) {
        // Gone already is what was asked for.
        if (!isNotFound(error)) throw error;
      }
      saver.drop(set.id);
    },
    onSuccess: (_, removed) => {
      writeSession(client, userId, sessionId, withSets(exerciseId, sets => sets.filter(set => set.id !== removed.id)));
      void refreshAround(client, userId, sessionId);
    },
    onError: error => {
      toast.error(isConflict(error) ? 'Esta série mudou em outro lugar. Confira e tire de novo.' : writeError(error, 'Não foi possível tirar a série. Tente de novo em instantes.'));
      if (isConflict(error)) void reread();
    },
  });
  return { add, remove };
}

export type FinishResult = 'SAVED' | 'DISCARDED' | 'UNSAVED' | 'FAILED';
/** Ends the workout after every set is saved. With one that is not, says so and ends nothing. */
export function useFinishWorkout(session: WorkoutSession) {
  const { userId } = useAuth();
  const client = useQueryClient();
  const refresh = useRefreshHealth();
  const { live } = useLiveSession(session.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  const finish = async (): Promise<FinishResult> => {
    if (running.current) return 'FAILED';
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      if ((await live.saver.flush()).length) return 'UNSAVED';
      const known = client.getQueryData<WorkoutSession>(sessionKey(userId, session.id)) ?? session;
      const end = await sessionService.finish(session.id, known.version);
      live.ended = true;
      live.skipRest();
      client.setQueryData(currentKey(userId), null);
      if (end.session) writeSession(client, userId, session.id, () => end.session!);
      return end.outcome;
    } catch (failure) {
      // Without any set done the session is gone after the first try, whose answer may have been lost.
      if (isNotFound(failure)) {
        live.ended = true;
        client.setQueryData(currentKey(userId), null);
        return 'DISCARDED';
      }
      if (isConflict(failure)) void client.invalidateQueries({ queryKey: sessionKey(userId, session.id), exact: true });
      setError(isConflict(failure) ? 'O treino mudou em outro lugar. Confira as séries e finalize de novo.'
        : apiError(failure).message ?? 'Não foi possível encerrar agora. Suas séries estão salvas: tente de novo.');
      return 'FAILED';
    } finally {
      running.current = false;
      setBusy(false);
      void refresh();
    }
  };
  return { finish, busy, error, clearError: useCallback(() => setError(null), []) };
}

/** Runs once the person leaves the screen, by any way out. */
function useLeave(leave: () => void) {
  const open = useRef(false);
  const latest = useRef(leave);
  latest.current = leave;
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
      // React mounts twice in development: only a screen that stays closed was left.
      window.setTimeout(() => { if (!open.current) latest.current(); }, 0);
    };
  }, []);
}

/** Leaving the live workout: one without any exercise leaves nothing behind, and the Resumo hears of the sets of the others. */
export function useLeaveLive(id: number) {
  const { userId } = useAuth();
  const client = useQueryClient();
  const refresh = useRefreshHealth();
  useLeave(() => {
    const live = openLiveSession(userId, id);
    const session = client.getQueryData<WorkoutSession>(sessionKey(userId, id));
    if (!live || live.ended || session?.status !== 'IN_PROGRESS') return;
    if (session.exercises.length > 0) {
      void client.invalidateQueries({ queryKey: summaryKey(userId) });
      return;
    }
    live.ended = true;
    client.setQueryData(currentKey(userId), null);
    // If it does not get there, the next workout takes the place of this one without asking.
    sessionService.finish(id, session.version).catch(() => { live.ended = false; }).finally(() => void refresh());
  });
}

/**
 * Leaving the result with corrections to save. The button of the screen asks first; the back of the browser cannot be
 * held, so what does not get saved is told on the next screen, with the way back to it.
 */
export function useLeaveReport(id: number, name: string) {
  const { userId } = useAuth();
  const navigate = useNavigate();
  useLeave(() => {
    void openLiveSession(userId, id)?.saver.flush().then(unsaved => {
      if (unsaved.length) toast.error(`Há correções que não foram salvas em ${name}.`, { duration: UNDO_TOAST_MS, action: { label: 'Ver treino', onClick: () => navigate(`${LIVE_PATH}/${id}`) } });
    });
  });
}

/** The fixed note, edited in the middle of the workout and shown in every other one. */
export function useSessionNote(sessionId: number, item: SessionExercise) {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: ({ version, text }: { version: number; text: string }) => exerciseService.annotate(item.exercise, version, text.trim() || null),
    onSuccess: note => {
      writeSession(client, userId, sessionId, session => session && ({
        ...session, exercises: session.exercises.map(exercise => (exercise.id === item.id ? { ...exercise, note } : exercise)),
      }));
      // The demonstration of an exercise of the person shows the same note.
      void client.invalidateQueries({ queryKey: healthKey(userId, 'exercise', item.exercise.source, item.exercise.id) });
    },
    onError: error => { if (isConflict(error)) void client.invalidateQueries({ queryKey: sessionKey(userId, sessionId), exact: true }); },
  });
}
