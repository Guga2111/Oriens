import { isAxiosError } from 'axios';
import { apiError } from '@/lib/api-error';
import { guardLeaving } from '@/lib/leave-guard';
import type { DietDay, MealSlot } from '@/types/health';

/** One change of a day. Its `send` reads the versions from the day it receives, which is the last one known. */
export type DayWrite = {
  date: string;
  /** What it changes. Only the last write of a key counts: it takes the place of one not sent yet, or that fails. */
  key: string;
  /** The meal it changes, to say so beside it. */
  slot?: MealSlot;
  /** What to tell when it does not go: "A resposta de Almoço não foi salva." */
  failure: string;
  /** The day as it will be, to show before the answer. */
  show?: (day: DietDay) => DietDay;
  send: (day: DietDay) => Promise<DietDay>;
  /** The day already has it, as after an answer that got lost. */
  done?: (day: DietDay) => boolean;
  onSaved?: (day: DietDay) => void;
};
/** `waiting` also while it is on its way. `failed` may go by itself later; `refused` and `conflict` wait for the person. */
export type WriteState = 'waiting' | 'failed' | 'refused' | 'conflict';
export type PendingWrite = { id: number; write: DayWrite; state: WriteState; message: string | null };

interface DietWriterOptions {
  known: (date: string) => DietDay | undefined;
  /** Reads the day from the API and keeps it. */
  read: (date: string) => Promise<DietDay>;
  keep: (day: DietDay) => void;
  /** It was not saved, and no Dieta screen is open to say so. */
  onUnseen: (pending: PendingWrite) => void;
  /** One that `onUnseen` told is no longer pending. */
  onSettled: (pending: PendingWrite) => void;
}

const CONFLICT = 'O dia mudou em outro lugar. Confira como ele está antes de repetir.';
const OFFLINE = 'A conexão falhou.';
const statusOf = (error: unknown) => (isAxiosError(error) ? error.response?.status : undefined);
/** Nobody knows whether it got there. */
const isUnanswered = (error: unknown) => { const status = statusOf(error); return status === undefined || status >= 500; };
export class DayConflict extends Error {
  constructor() { super(CONFLICT); }
}

/**
 * Sends the changes of the days of one account. Each day has one request at a time, with the versions of the last answer,
 * so two taps in a row never race. What fails stays here, in memory only, until it goes or the person gives it up.
 */
export class DietWriter {
  private entries: PendingWrite[] = [];
  private tails = new Map<string, Promise<unknown>>();
  /** The one on its way: a newer write waits for it instead of taking its place. */
  private sending = new Set<number>();
  /** The days whose last answer was lost: what is known of them may be old. */
  private doubted = new Set<string>();
  private listeners = new Set<() => void>();
  private watchers = 0;
  private nextId = 1;
  private closed = false;

  constructor(private readonly options: DietWriterOptions) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  /** The same array until something changes, as useSyncExternalStore asks. */
  getSnapshot = () => this.entries;

  /** A Dieta screen is open to tell what fails. Leaving it with something unsaved tells it elsewhere. */
  watch = () => {
    this.watchers += 1;
    this.entries.forEach(this.options.onSettled);
    return () => {
      this.watchers -= 1;
      if (!this.watchers) this.entries.filter(({ state }) => state !== 'waiting').forEach(this.options.onUnseen);
    };
  };

  /** Sends a change without making the person wait. */
  put(write: DayWrite) {
    this.entries.filter(entry => entry.write.key === write.key && entry.write.date === write.date && !this.sending.has(entry.id)).forEach(entry => this.discard(entry.id));
    const entry: PendingWrite = { id: this.nextId, write, state: 'waiting', message: null };
    this.nextId += 1;
    this.publish([...this.entries, entry]);
    void this.process(entry.id);
  }

  retry = (id: number) => {
    if (!this.entries.some(entry => entry.id === id && entry.state !== 'waiting')) return;
    this.set(id, { state: 'waiting', message: null });
    void this.process(id);
  };
  /** Back online, what only lost the connection goes by itself. */
  retryFailed = () => this.entries.filter(({ state }) => state === 'failed').forEach(({ id }) => this.retry(id));
  discard = (id: number) => this.remove(id);

  /** A day was just read: what failed without an answer may have got there. */
  settle(day: DietDay) {
    this.entries.filter(({ state, write }) => state !== 'waiting' && write.date === day.date && write.done?.(day)).forEach(({ id }) => this.remove(id));
  }

  /** Nothing else is sent nor told, as after a sign-out. */
  close() {
    this.closed = true;
    this.entries.forEach(this.options.onSettled);
    this.publish([]);
    this.listeners.clear();
  }

  private async process(id: number) {
    const entry = this.entries.find(one => one.id === id);
    if (!entry) return;
    await this.queue(entry.write.date, async () => {
      // It may have been replaced while it waited, or need the person first.
      if (!this.entries.some(one => one.id === id && one.state === 'waiting')) return;
      this.sending.add(id);
      try {
        const day = await this.send(entry.write);
        this.remove(id);
        if (!this.closed) entry.write.onSaved?.(day);
      } catch (error) {
        this.fail(id, error);
      } finally {
        this.sending.delete(id);
      }
    });
  }

  private queue(date: string, job: () => Promise<void>): Promise<void> {
    const turn = (this.tails.get(date) ?? Promise.resolve()).then(job);
    const tail = turn.catch(() => undefined).then(() => { if (this.tails.get(date) === tail) this.tails.delete(date); });
    this.tails.set(date, tail);
    return turn;
  }

  private async send(write: DayWrite): Promise<DietDay> {
    const known = this.doubted.has(write.date) ? undefined : this.options.known(write.date);
    const day = known ?? await this.options.read(write.date);
    this.doubted.delete(write.date);
    if (write.done?.(day)) return day;
    try {
      const saved = await write.send(day);
      if (!this.closed) this.options.keep(saved);
      return saved;
    } catch (error) {
      if (isUnanswered(error)) this.doubted.add(write.date);
      const status = statusOf(error);
      if (status !== 409 && status !== 404) throw error;
      const now = await this.options.read(write.date);
      if (write.done?.(now)) return now;
      throw status === 409 ? new DayConflict() : error;
    }
  }

  private fail(id: number, error: unknown) {
    const failed = this.entries.find(one => one.id === id);
    const newer = failed && this.entries.find(one => one.id > id && one.write.key === failed.write.key && one.write.date === failed.write.date);
    if (newer) {
      // The person already wants something else: sent later, this one would go over it.
      this.remove(id);
      // What another place changed is not in what the person saw, so the newer one needs the confirmation in its place.
      const now = this.options.known(newer.write.date);
      if (error instanceof DayConflict && !(now && newer.write.done?.(now))) this.fail(newer.id, error);
      return;
    }
    const state = error instanceof DayConflict ? 'conflict' : isUnanswered(error) ? 'failed' : 'refused';
    this.set(id, { state, message: state === 'conflict' ? CONFLICT : state === 'failed' ? OFFLINE : apiError(error).message ?? null });
    const entry = this.entries.find(one => one.id === id);
    if (entry && !this.watchers && !this.closed) this.options.onUnseen(entry);
  }

  private set(id: number, change: Partial<PendingWrite>) {
    this.publish(this.entries.map(entry => (entry.id === id ? { ...entry, ...change } : entry)));
  }
  private remove(id: number) {
    const entry = this.entries.find(one => one.id === id);
    if (!entry) return;
    this.publish(this.entries.filter(one => one.id !== id));
    this.options.onSettled(entry);
  }
  private publish(entries: PendingWrite[]) {
    if (this.closed && entries.length) return;
    this.entries = entries;
    guardLeaving(this, entries.length > 0);
    this.listeners.forEach(listener => listener());
  }
}

let current: { user: number | null; writer: DietWriter } | null = null;
const retryCurrent = () => current?.writer.retryFailed();

/** The writer of the account, which outlives the screen: closing a dialog, another date or another page loses nothing. */
export function dietWriter(user: number | null, create: () => DietWriter): DietWriter {
  if (current?.user === user) return current.writer;
  clearDietWriter();
  current = { user, writer: create() };
  window.addEventListener('online', retryCurrent);
  return current.writer;
}

/** Forgets what was not sent, as when the session of the account changes. */
export function clearDietWriter() {
  current?.writer.close();
  current = null;
  window.removeEventListener('online', retryCurrent);
}
