import type { Page } from '@playwright/test';
import type { LibraryEntry, MediaCollection, MediaCollectionDetail, MediaType } from '../../src/types/entertainment';
import { visualLibrary } from './entertainment-fixtures';

const TYPE_ORDER: MediaType[] = ['MOVIE', 'SERIES', 'ANIME', 'GAME', 'BOOK'];
const entryById = (id: number) => visualLibrary.find(entry => entry.id === id)!;

type Seed = { id: number; name: string; description: string; entries: number[] };

/**
 * The prototype's collections (docs/plans/prototypes/lazer.html): Japão mixes three types, Ficção científica has two
 * items and Família holds Quarto de Despejo, which has no cover.
 */
const SEEDS: Seed[] = [
  { id: 1, name: 'Japão', description: 'Animes, filmes e séries que se passam no Japão ou vêm de lá.', entries: [14, 2, 17, 19, 10, 5, 21] },
  { id: 2, name: 'Ficção científica essencial', description: 'Para rever sempre que der.', entries: [7, 3] },
  { id: 3, name: 'Para ler e ver com a família', description: 'Coisas que o pessoal de casa também curte, de qualquer tipo.', entries: [1, 19, 15, 8] },
];

/** A collection as the API sends it: the count, the types in the app's order and the first four covers. */
function view(seed: Seed, version: number): MediaCollection {
  const entries = seed.entries.map(entryById);
  const types = TYPE_ORDER.filter(type => entries.some(entry => entry.item.type === type));
  return {
    id: seed.id, version, name: seed.name, description: seed.description, itemCount: entries.length, types,
    covers: entries.slice(0, 4).map(entry => entry.item), createdAt: '2026-11-01T12:00:00Z', updatedAt: '2026-12-01T12:00:00Z',
  };
}

const page = (content: MediaCollection[]) => ({ content, number: 0, size: 100, totalElements: content.length, totalPages: 1, last: true, first: true });

/** The collections every Lazer screen reads for the Coleção filter and Adicionar à coleção. */
export async function routeCollectionList(page_: Page) {
  await page_.route('**/visual-api/entertainment/collections?*', route => route.fulfill({ json: page(SEEDS.map(seed => view(seed, 3))) }));
}

export type CollectionsState = 'ok' | 'loading' | 'error' | 'empty';

/**
 * Answers Coleções like the API: the list, one collection with its entries in order, a new collection, an item added,
 * an item removed and a new order checked against the version in If-Match. `setState` switches the list between loading,
 * failure, empty and the collections.
 */
export async function routeCollections(page_: Page, initialState: CollectionsState = 'ok') {
  let state = initialState;
  const seeds = SEEDS.map(seed => ({ ...seed, entries: [...seed.entries], version: 3 }));
  const mutations: { method: string; path: string; version: string | null; body: unknown }[] = [];
  const detail = (seed: (typeof seeds)[number]): MediaCollectionDetail => ({
    collection: view(seed, seed.version), items: seed.entries.map(entryById) as LibraryEntry[],
  });

  await page_.route('**/visual-api/entertainment/collections?*', route => {
    if (state === 'loading') return;
    if (state === 'error') return route.fulfill({ status: 503, json: { code: 'TEMPORARILY_UNAVAILABLE' } });
    return route.fulfill({ json: page(state === 'empty' ? [] : seeds.map(seed => view(seed, seed.version))) });
  });
  await page_.route('**/visual-api/entertainment/collections', route => {
    const body = route.request().postDataJSON() as { name: string; description: string | null };
    mutations.push({ method: 'POST', path: '', version: null, body });
    const seed = { id: seeds.length + 1, name: body.name, description: body.description ?? '', entries: [], version: 0 };
    seeds.push(seed);
    return route.fulfill({ status: 201, json: view(seed, 0) });
  });
  await page_.route('**/visual-api/entertainment/collections/**', route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/collections\//, '');
    const [id, ...rest] = path.split('/');
    const seed = seeds.find(candidate => String(candidate.id) === id);
    if (!seed) return route.fulfill({ status: 404, json: { code: 'NOT_FOUND', message: 'Coleção não encontrada.' } });
    if (request.method() === 'GET') return route.fulfill({ json: detail(seed) });
    const body = request.postDataJSON?.() ?? null;
    const version = request.headers()['if-match'] ?? null;
    mutations.push({ method: request.method(), path: rest.join('/'), version, body });
    if (rest[0] === 'order') {
      if (version !== `"${seed.version}"`) return route.fulfill({ status: 409, json: { code: 'VERSION_CONFLICT' } });
      seed.entries = (body as { entryIds: number[] }).entryIds;
    } else if (rest[0] === 'items' && request.method() === 'POST') {
      const entryId = (body as { entryId: number }).entryId;
      if (!seed.entries.includes(entryId)) seed.entries.push(entryId);
      seed.version += 1;
      return route.fulfill({ json: view(seed, seed.version) });
    } else if (rest[0] === 'items') {
      seed.entries = seed.entries.filter(entry => String(entry) !== rest[1]);
    }
    seed.version += 1;
    return route.fulfill({ json: detail(seed) });
  });
  return { mutations, setState: (next: CollectionsState) => { state = next; } };
}
