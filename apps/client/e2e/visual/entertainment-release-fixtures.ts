import type { Page } from '@playwright/test';
import type { LibraryEntry, ReleaseEvent, ReleaseInfo } from '../../src/types/entertainment';
import { COVER_ORIGIN, visualLibrary } from './entertainment-fixtures';

function premiere(externalId: string, type: ReleaseInfo['type'], title: string, date: string, cover = true): ReleaseInfo {
  return {
    ref: { provider: type === 'GAME' ? 'igdb' : 'tmdb', externalId },
    type, title, date, images: cover ? { cover: `${COVER_ORIGIN}/covers/${externalId}.svg` } : {},
    episode: null, season: null,
  };
}

const duna = premiere('duna-messias', 'MOVIE', 'Duna: Messias', '2026-12-18');
const gta = premiere('gta-6', 'GAME', 'Grand Theft Auto VI', '2026-12-10');
const staged = [
  premiere('zootopia-2', 'MOVIE', 'Zootopia 2', '2026-12-03'),
  premiere('metroid-4', 'GAME', 'Metroid Prime 4: Beyond', '2026-12-04'),
  gta,
  premiere('witcher-4', 'SERIES', 'The Witcher — Temporada 4', '2026-12-12'),
  duna,
  premiere('avatar-3', 'MOVIE', 'Avatar: Fogo e Cinzas', '2026-12-18'),
  premiere('kaiju-2', 'ANIME', 'Kaiju No. 8 — 3ª temporada', '2026-12-21'),
  premiere('stranger-5', 'SERIES', 'Stranger Things — Temporada 5', '2026-12-25'),
];
const book = visualLibrary[7];
const chainsaw = visualLibrary[4];

function planned(release: ReleaseInfo, id: number): LibraryEntry {
  return {
    ...visualLibrary[0], id, version: 4, pinnedAt: null, item: {
      ...visualLibrary[0].item, id: id + 100, images: release.images, title: release.title, type: release.type,
    },
  };
}

export const releaseSamples = {
  duna, gta,
  popular: staged,
  mine: [
    { release: { ...gta, ref: null }, entry: planned(gta, 1021) },
    { release: { ...chainsaw.item, ref: null, date: '2026-12-12', episode: 9, season: 1 }, entry: chainsaw },
    { release: { ...duna, ref: null }, entry: planned(duna, 1022) },
    { release: { ...book.item, images: {}, ref: null, date: '2027-02-10', episode: null, season: null }, entry: book },
  ] satisfies ReleaseEvent[],
};

export async function routeReleases(page: Page, initialState = 'ok') {
  let state = initialState;
  let selected: ReleaseInfo | undefined;
  const tracked = new Map([
    [gta.ref!.externalId, planned(gta, 1021)],
    [duna.ref!.externalId, planned(duna, 1022)],
  ]);
  const mutations = { key: '', version: '' };
  await page.route('**/visual-api/entertainment/releases?*', async route => {
    if (state === 'loading') return;
    if (state === 'error') return route.fulfill({ status: 503, json: { code: 'TEMPORARILY_UNAVAILABLE' } });
    const params = new URL(route.request().url()).searchParams;
    const mine = params.get('view') === 'MY_LIST';
    const source = mine ? releaseSamples.mine
      : staged.map(release => ({ release, entry: tracked.get(release.ref!.externalId) ?? null }));
    const events = state === 'empty' ? [] : source.filter(({ release }) =>
      release.date.startsWith(params.get('month') ?? '') && (!params.has('types') || params.get('types') === release.type)
      && (state !== 'partial' || release.type !== 'GAME'));
    return route.fulfill({ json: { events, failedTypes: state === 'partial' ? ['GAME'] : [] } });
  });
  await page.route('**/visual-api/entertainment/items/resolve', async route => {
    selected = staged.find(release => release.ref?.externalId === route.request().postDataJSON().externalId);
    return route.fulfill({ json: { id: 1100 } });
  });
  await page.route('**/visual-api/entertainment/library', async route => {
    mutations.key = route.request().headers()['idempotency-key'];
    if (!selected?.ref) return route.fulfill({ status: 400, json: {} });
    const entry = planned(selected, 1000);
    tracked.set(selected.ref.externalId, entry);
    return route.fulfill({ status: 201, json: entry });
  });
  await page.route('**/visual-api/entertainment/library/1000', async route => {
    mutations.version = route.request().headers()['if-match'];
    if (selected?.ref) tracked.delete(selected.ref.externalId);
    return route.fulfill({ status: 204 });
  });
  return { setState: (next: string) => { state = next; }, mutations };
}
