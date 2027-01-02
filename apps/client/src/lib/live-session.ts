import type { SetSaver } from '@/lib/set-saver';
import type { WorkoutSet } from '@/types/health';

/** Counted by the instant it ends, so a tab in the background loses nothing. */
export type Rest = { endsAt: number; totalMs: number };
type LiveState = { activeId: number | null; rest: Rest | null };

const REST_MS = 90_000;
/** The least that taking time off leaves. */
const MIN_REST_MS = 5_000;

/**
 * What only this tab knows of a workout under way: the sets still to save, the exercise on screen and the rest. It outlives
 * the screen, so minimizing the workout loses nothing, and it never goes to the browser's storage.
 */
export class LiveSession {
  private state: LiveState = { activeId: null, rest: null };
  private listeners = new Set<() => void>();
  private hasEnded = false;
  private markedListener: ((set: WorkoutSet) => void) | null = null;

  /** The sets that already had their celebration or notice: marking one again does not bring it back. */
  readonly told = new Set<number>();
  /** The workout was finished or dropped, so leaving the screen has nothing to end. */
  get ended() { return this.hasEnded; }
  end = () => { this.hasEnded = true; };
  /** The end did not get there: the workout goes on. */
  reopen = () => { this.hasEnded = false; };
  /** Hears of a set that has just been marked and saved; only the workout screen does, while it is open. */
  get onMarked() { return this.markedListener; }
  hearMarked = (listener: (set: WorkoutSet) => void) => {
    this.markedListener = listener;
    return () => { this.markedListener = null; };
  };

  constructor(readonly saver: SetSaver) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  getSnapshot = () => this.state;

  /** The exercise on screen, by its id in the session. */
  open = (activeId: number | null) => this.set({ activeId });
  startRest = () => this.set({ rest: { endsAt: Date.now() + REST_MS, totalMs: REST_MS } });
  skipRest = () => this.set({ rest: null });
  adjustRest = (byMs: number) => {
    const { rest } = this.state;
    if (!rest) return;
    const left = Math.max(MIN_REST_MS, rest.endsAt - Date.now() + byMs);
    this.set({ rest: { endsAt: Date.now() + left, totalMs: Math.max(rest.totalMs, left) } });
  };

  private set(change: Partial<LiveState>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach(listener => listener());
  }
}

const sessions = new Map<string, LiveSession>();
/** Back online, what failed goes by itself, also from a workout that is no longer on screen. */
const retryAll = () => sessions.forEach(session => void session.saver.flush());

export function liveSession(user: number | null, sessionId: number, create: () => SetSaver): LiveSession {
  const key = `${user}:${sessionId}`;
  const known = sessions.get(key);
  if (known) return known;
  if (!sessions.size) window.addEventListener('online', retryAll);
  const created = new LiveSession(create());
  sessions.set(key, created);
  return created;
}

/** The one of a workout that this tab has already opened. */
export const openLiveSession = (user: number | null, sessionId: number) => sessions.get(`${user}:${sessionId}`);

/** Forgets every workout, as when the session of the account changes: what was typed belongs to who typed it. */
export function clearLiveSessions() {
  sessions.forEach(session => session.saver.close());
  sessions.clear();
  window.removeEventListener('online', retryAll);
}
