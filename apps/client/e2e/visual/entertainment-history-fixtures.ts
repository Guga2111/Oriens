import type { Page } from '@playwright/test';
import type { ConsumptionRecord, HistoryRecord } from '../../src/types/entertainment';
import { visualLibrary } from './entertainment-fixtures';

/** A prototype time on a product day (America/Recife, UTC−3) as the instant the API sends. */
const loggedAt = (day: string, time: string) => new Date(`${day}T${time}:00-03:00`).toISOString();

const RECORD = {
  season: null, episode: null, minutes: null, platform: null, startPage: null, endPage: null, fromStatus: null, toStatus: null, rating: null,
};

function row(id: number, entryId: number, day: string, time: string, type: ConsumptionRecord['type'],
             fields: Partial<ConsumptionRecord> = {}, cycleNumber = 1): HistoryRecord {
  const entry = visualLibrary.find(candidate => candidate.id === entryId)!;
  return {
    entryId, item: entry.item, cycleId: entryId + 500, cycleNumber, cycleVersion: 4,
    record: { ...RECORD, ...fields, id, type, occurredOn: day, createdAt: loggedAt(day, time) } as ConsumptionRecord,
  };
}

/**
 * The Histórico of the prototype (docs/plans/prototypes/lazer.html, 8 Dec 2026): the same items, days and times. The
 * entry added as Quero assistir has no record in the API, since a new entry starts without a cycle.
 */
export const visualHistory: HistoryRecord[] = [
  row(1, 2, '2026-12-06', '22:41', 'EPISODE', { season: 1, episode: 5 }),
  row(13, 2, '2026-12-06', '21:55', 'EPISODE', { season: 1, episode: 4 }),
  row(2, 4, '2026-12-06', '20:10', 'GAME_SESSION', { minutes: 90, platform: 'PC' }),
  row(3, 5, '2026-12-05', '23:02', 'EPISODE', { season: 1, episode: 8 }),
  row(4, 6, '2026-12-05', '21:15', 'READING_SESSION', { startPage: 80, endPage: 112 }),
  row(5, 3, '2026-12-04', '21:30', 'EPISODE', { season: 2, episode: 4 }),
  row(6, 4, '2026-12-03', '19:48', 'GAME_SESSION', { minutes: 45, platform: 'PC' }),
  row(8, 7, '2026-12-02', '23:40', 'WATCH', {}, 2),
  row(9, 9, '2026-12-01', '22:05', 'STATUS', { fromStatus: 'IN_PROGRESS', toStatus: 'DROPPED' }),
  row(10, 4, '2026-11-29', '16:20', 'GAME_SESSION', { minutes: 120, platform: 'Nintendo Switch 2' }),
  row(11, 6, '2026-11-28', '22:30', 'READING_SESSION', { startPage: 24, endPage: 80 }),
  row(12, 11, '2026-11-25', '21:10', 'RATING', { rating: 8 }),
];

export type HistoryState = 'ok' | 'loading' | 'error' | 'empty';

/**
 * Answers the Histórico like the API: the days of `from`/`to`, the `type` and the title in `q`; a removal or a new date
 * changes the diary the next read returns. `setState` switches between loading, failure, empty and the diary.
 */
export async function routeHistory(page: Page, initialState: HistoryState = 'ok') {
  let state = initialState;
  let rows = [...visualHistory];
  const mutations: { method: string; id: string; version: string | null; body: unknown }[] = [];
  await page.route('**/visual-api/entertainment/history?*', route => {
    if (state === 'loading') return;
    if (state === 'error') return route.fulfill({ status: 503, json: { code: 'TEMPORARILY_UNAVAILABLE' } });
    const params = new URL(route.request().url()).searchParams;
    const from = params.get('from');
    const to = params.get('to');
    const type = params.get('type');
    const q = params.get('q')?.toLowerCase();
    const content = state === 'empty' ? [] : rows.filter(r => (!from || r.record.occurredOn >= from) && (!to || r.record.occurredOn <= to)
      && (!type || r.item.type === type) && (!q || r.item.title.toLowerCase().includes(q)));
    return route.fulfill({ json: { content, number: 0, size: 50, totalElements: content.length, totalPages: 1, last: true, first: true } });
  });
  await page.route('**/visual-api/entertainment/history/*', async route => {
    const request = route.request();
    const id = request.url().split('/').pop()!;
    const body = request.postDataJSON?.() ?? null;
    mutations.push({ method: request.method(), id, version: request.headers()['if-match'] ?? null, body });
    if (request.method() === 'DELETE') {
      rows = rows.filter(r => String(r.record.id) !== id);
      return route.fulfill({ status: 204 });
    }
    const occurredOn = (body as { occurredOn: string }).occurredOn;
    rows = rows.map(r => (String(r.record.id) === id ? { ...r, cycleVersion: r.cycleVersion + 1, record: { ...r.record, occurredOn } } : r))
      .sort((a, b) => b.record.occurredOn.localeCompare(a.record.occurredOn));
    return route.fulfill({ json: rows.find(r => String(r.record.id) === id) });
  });
  return { mutations, setState: (next: HistoryState) => { state = next; } };
}
