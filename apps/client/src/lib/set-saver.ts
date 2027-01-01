import { isAxiosError } from 'axios';
import { apiError } from '@/lib/api-error';
import type { SetValues, WorkoutSet } from '@/types/health';

export type SetState = 'editing' | 'saving' | 'failed' | 'conflict';
/** What the person changed in a set and the API has not confirmed yet. */
export type PendingSet = { edits: Partial<SetValues>; state: SetState; message: string | null };
type Entry = PendingSet & {
  /** The set the edits were made on; its version goes in the If-Match. */
  base: WorkoutSet;
  /** Marked as done since it was last told. */
  marked: boolean;
  /** Sent without an answer: any of them may have got there. */
  unanswered: SetValues[];
};

interface SetSaverOptions {
  send: (setId: number, version: number, values: SetValues) => Promise<WorkoutSet>;
  /** Reads the session again and gives the set as it is now, or undefined when it is gone. */
  reread: (setId: number) => Promise<WorkoutSet | undefined>;
  /** `marked` when this is what made the set done; `corrected` when it already was, so other records may have changed. */
  onSaved: (set: WorkoutSet, change: { marked: boolean; corrected: boolean }) => void;
  /** The set no longer exists: what was typed in it has nowhere to go. */
  onGone: () => void;
}

const FIELDS = ['type', 'weightKg', 'reps', 'rir', 'done'] as const;
export const setValues = ({ type, weightKg, reps, rir, done }: SetValues): SetValues => ({ type, weightKg, reps, rir, done });
const same = (a: SetValues, b: SetValues) => FIELDS.every(field => a[field] === b[field]);
/** The edits that the set does not have yet. */
const missingIn = (set: SetValues, edits: Partial<SetValues>) =>
  Object.fromEntries(Object.entries(edits).filter(([field, value]) => set[field as keyof SetValues] !== value)) as Partial<SetValues>;
const isEmpty = (edits: Partial<SetValues>) => Object.keys(edits).length === 0;

const OFFLINE = 'Não foi salva. O que você digitou continua aqui.';
const CONFLICT = 'Mudou em outro lugar. Escolha o que vale.';

/** The queues with something unsaved, so the browser asks before it closes the page. */
const unsaved = new Set<SetSaver>();
const askBeforeLeaving = (event: BeforeUnloadEvent) => event.preventDefault();

/**
 * Saves the sets of one session. Each set has one request at a time: what changes meanwhile goes in the next one, with
 * the version of the last answer, so the last edit wins. What fails stays here, in memory only, until it is sent again.
 */
export class SetSaver {
  private entries = new Map<number, Entry>();
  private jobs = new Map<number, Promise<void>>();
  private again = new Set<number>();
  private closed = false;
  private listeners = new Set<() => void>();
  private shown: ReadonlyMap<number, PendingSet> = new Map();

  constructor(private readonly options: SetSaverOptions) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  /** The same object until something changes, as useSyncExternalStore asks. */
  getSnapshot = () => this.shown;

  /** Keeps a change without sending it, as while a number is being typed. */
  edit(set: WorkoutSet, change: Partial<SetValues>) {
    const entry: Entry = this.entries.get(set.id) ?? { base: set, edits: {}, state: 'editing', message: null, marked: false, unanswered: [] };
    const all = { ...entry.edits, ...change };
    // With a request out or unanswered, nobody knows what the set has: going back to the old value still has to be sent.
    const edits = this.jobs.has(set.id) || entry.unanswered.length ? all : missingIn(entry.base, all);
    this.keep(set.id, { ...entry, edits });
  }

  /** Sends what is pending of a set. During another request, waits for it and sends only what is new. */
  save(setId: number): Promise<void> {
    const running = this.jobs.get(setId);
    if (running) {
      this.again.add(setId);
      return running;
    }
    const entry = this.entries.get(setId);
    if (!entry || entry.state === 'conflict') return Promise.resolve();
    const job = this.run(setId).finally(() => {
      this.jobs.delete(setId);
      this.again.delete(setId);
    });
    this.jobs.set(setId, job);
    return job;
  }

  /** Sends all that is pending and says which sets are still unsaved. A conflict waits for the person. */
  async flush(): Promise<number[]> {
    await Promise.all([...this.entries.keys()].map(id => this.save(id)));
    return [...this.entries.keys()];
  }

  /** After a conflict: what the person typed over the set as it is now, or the set as it is. */
  resolve(setId: number, choice: 'mine' | 'theirs') {
    const entry = this.entries.get(setId);
    if (!entry) return;
    this.keep(setId, { ...entry, edits: choice === 'mine' ? missingIn(entry.base, entry.edits) : {}, state: 'editing', message: null });
    void this.save(setId);
  }

  /** Waits for a request that is out, so the version in the cache is the last one. */
  idle = (setId: number): Promise<void> => this.jobs.get(setId) ?? Promise.resolve();

  /** Forgets a set that was removed. */
  drop(setId: number) {
    if (this.entries.delete(setId)) this.publish();
  }

  /** Nothing else is sent nor told, as after a sign-out. */
  close() {
    this.closed = true;
    this.entries.clear();
    this.publish();
  }

  private async run(setId: number): Promise<void> {
    let more = true;
    while (more) {
      const entry = this.entries.get(setId);
      if (!entry) return;
      const sent = { ...setValues(entry.base), ...entry.edits };
      this.again.delete(setId);
      this.keep(setId, { ...entry, state: 'saving', message: null });
      try {
        const saved = await this.options.send(setId, entry.base.version, sent);
        more = this.answered(setId, saved);
      } catch (error) {
        more = await this.refused(setId, error, sent);
      }
    }
  }

  /** Takes the answer in and says whether something changed meanwhile and has to be sent. */
  private answered(setId: number, saved: WorkoutSet): boolean {
    const entry = this.entries.get(setId);
    if (!entry) return false;
    const edits = missingIn(saved, entry.edits);
    const more = !isEmpty(edits) && this.again.has(setId);
    const marked = entry.marked || (!entry.base.done && saved.done);
    // The saved set goes to the cache first: without its edits, the entry stops covering the old one.
    this.options.onSaved(saved, { marked: !more && marked && saved.done, corrected: entry.base.done });
    this.keep(setId, { base: saved, edits, state: 'editing', message: null, marked: more && marked, unanswered: [] });
    return more;
  }

  /** Keeps what was typed and says whether to send it again at once, on top of what an unanswered request did save. */
  private async refused(setId: number, error: unknown, sent: SetValues): Promise<boolean> {
    const status = isAxiosError(error) ? error.response?.status : undefined;
    if (status !== 409 && status !== 404) {
      const refusal = status && status < 500 && status !== 401 ? apiError(error).message : undefined;
      this.fail(setId, refusal ?? OFFLINE, refusal ? undefined : sent);
      return false;
    }
    let now: WorkoutSet | undefined;
    try {
      now = await this.options.reread(setId);
    } catch {
      this.fail(setId, OFFLINE);
      return false;
    }
    const entry = this.entries.get(setId);
    if (!entry) return false;
    if (!now) {
      this.drop(setId);
      this.options.onGone();
      return false;
    }
    const current = now;
    if (entry.unanswered.some(values => same(values, setValues(current)))) {
      this.keep(setId, { ...entry, base: current, marked: entry.marked || (!entry.base.done && current.done), unanswered: [] });
      return this.entries.has(setId);
    }
    this.keep(setId, { ...entry, base: current, state: 'conflict', message: CONFLICT, unanswered: [] });
    return false;
  }

  private fail(setId: number, message: string, unanswered?: SetValues) {
    const entry = this.entries.get(setId);
    if (entry) this.keep(setId, { ...entry, state: 'failed', message, unanswered: unanswered ? [...entry.unanswered, unanswered] : entry.unanswered });
  }

  private keep(setId: number, entry: Entry) {
    if (this.closed) return;
    if (isEmpty(entry.edits) && !entry.unanswered.length) this.entries.delete(setId);
    else this.entries.set(setId, entry);
    this.publish();
  }

  private publish() {
    this.shown = new Map([...this.entries].map(([id, { edits, state, message }]) => [id, { edits, state, message }]));
    const asking = unsaved.size > 0;
    if (this.entries.size) unsaved.add(this);
    else unsaved.delete(this);
    if (!asking && unsaved.size) window.addEventListener('beforeunload', askBeforeLeaving);
    if (asking && !unsaved.size) window.removeEventListener('beforeunload', askBeforeLeaving);
    this.listeners.forEach(listener => listener());
  }
}
