import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/ui/sonner';
import { useAuth } from '@/context/AuthContext';
import { useCreationAttempt } from '@/hooks/useCreationAttempt';
import { settle, useRefreshHealth, writeError } from '@/hooks/useHealth';
import { currentSessionOptions, isConflict, sessionOptions, useLiveOf, writeSession } from '@/hooks/useWorkoutSession';
import { apiError } from '@/lib/api-error';
import { openLiveSession } from '@/lib/live-session';
import { FREE_WORKOUT, LIVE_PATH, refKey } from '@/lib/workout';
import { sessionService } from '@/services/workoutService';
import type { ExerciseRef, WorkoutSession } from '@/types/health';

/** `workoutId` is null in a free workout, which starts with `exercises` or empty. */
export type WorkoutRequest = { workoutId: number | null; name: string; exercises?: ExerciseRef[] };

const FAILED = 'Não foi possível abrir o treino. Tente de novo: ele não é criado duas vezes.';

/**
 * Starts, repeats and opens workouts. Only one is under way at a time: with another open, `conflict` has it until the
 * person decides, and the change goes in one request that keeps the sets done.
 */
export function useStartWorkout() {
  const { userId } = useAuth();
  const client = useQueryClient();
  const navigate = useNavigate();
  const attempt = useCreationAttempt();
  const liveOf = useLiveOf();
  const refresh = useRefreshHealth();
  const asked = useRef('');
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState<{ request: WorkoutRequest; current: WorkoutSession } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = (id: number) => navigate(`${LIVE_PATH}/${id}`);
  const put = (session: WorkoutSession) => {
    writeSession(client, userId, session.id, () => session);
    client.setQueryData(currentSessionOptions(userId).queryKey, session);
  };
  const addTo = async (session: WorkoutSession, exercises: ExerciseRef[]) => {
    const next = await sessionService.addExercises(session.id, exercises, crypto.randomUUID());
    put(next);
    const [first] = exercises;
    liveOf(session.id).open(next.exercises.find(({ exercise }) => refKey(exercise) === refKey(first))?.id ?? null);
  };

  const begin = async (request: WorkoutRequest, replaces?: number): Promise<void> => {
    const input = { ...(request.workoutId !== null && { workoutId: request.workoutId }), ...(replaces !== undefined && { replacesSessionId: replaces }) };
    // Another workout, or taking the place of another one, is another intention.
    const intention = JSON.stringify([input, request.exercises?.map(refKey)]);
    if (asked.current !== intention) attempt.reset();
    asked.current = intention;
    let session: WorkoutSession;
    try {
      const { body, key } = attempt.prepare(input);
      session = await sessionService.start(body, key);
      attempt.reset();
    } catch (failure) {
      settle(attempt, failure);
      if (!isConflict(failure) || apiError(failure).code !== 'SESSION_IN_PROGRESS') throw failure;
      return ask(request);
    }
    put(session);
    // The one that gave its place is in the history now, and the Resumo shows this one.
    void refresh();
    if (request.exercises?.length) {
      try {
        await addTo(session, request.exercises);
      } catch {
        toast.error('O treino abriu, mas sem os exercícios. Adicione-os por aqui.');
      }
    }
    setConflict(null);
    open(session.id);
  };

  /** Another workout is under way: an empty one gives its place, and any other waits for the person. */
  const ask = async (request: WorkoutRequest) => {
    const options = { ...currentSessionOptions(userId), staleTime: 0 };
    let current = await client.fetchQuery(options);
    // What is still being saved counts as done, so the question says the truth.
    if (current && (await openLiveSession(userId, current.id)?.saver.flush())) current = await client.fetchQuery(options);
    if (!current) return begin(request);
    if (current.exercises.length === 0) return begin(request, current.id);
    setConflict({ request, current });
  };

  const run = async (action: () => Promise<void>, tell: (message: string) => void) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      tell(writeError(failure, FAILED));
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  const start = (request: WorkoutRequest) => run(() => begin(request), toast.error);

  return {
    busy, conflict, error, open, start,
    cancel: () => { setConflict(null); setError(null); },
    /** Ends the one under way with the sets done, or drops it without any, and starts the one that was asked. */
    replace: () => conflict && run(async () => {
      const { request, current } = conflict;
      const unsaved = await openLiveSession(userId, current.id)?.saver.flush();
      if (unsaved?.length) {
        setError('Ainda há séries que não foram salvas. Volte ao treino e salve antes de trocar.');
        return;
      }
      await begin(request, current.id);
    }, setError),
    /** The same workout of the routine again; without it, a free workout with the same exercises. */
    repeat: (sessionId: number) => run(async () => {
      const session = await client.fetchQuery(sessionOptions(userId, sessionId));
      await begin(session.workoutId !== null ? { workoutId: session.workoutId, name: session.name }
        : { workoutId: null, name: FREE_WORKOUT, exercises: session.exercises.map(({ exercise }) => exercise) });
    }, toast.error),
    /** Goes to the exercise in the workout under way, putting it there first if needed, or starts a free one with it. */
    train: (exercise: ExerciseRef) => run(async () => {
      const current = await client.fetchQuery({ ...currentSessionOptions(userId), staleTime: 0 });
      if (!current) return begin({ workoutId: null, name: FREE_WORKOUT, exercises: [exercise] });
      const present = current.exercises.find(item => refKey(item.exercise) === refKey(exercise));
      if (present) liveOf(current.id).open(present.id);
      else await addTo(current, [exercise]);
      open(current.id);
    }, toast.error),
  };
}
export type StartWorkout = ReturnType<typeof useStartWorkout>;
