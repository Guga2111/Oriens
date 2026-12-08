import type { Page } from "@playwright/test";
import type { LibraryEntry } from "../../src/types/entertainment";

/**
 * Minha lista of the prototype (docs/plans/prototypes/lazer.html, 8 Dec 2026): the same 21 items, order, states and
 * progress, so the screenshots compare with it side by side. Covers are the prototype's gradients, served as SVG.
 */
export const COVER_ORIGIN = "http://127.0.0.1:4179/visual-api";

const covers: Record<string, [number, number]> = {
  "ainda-estou-aqui": [45, 210],
  "frieren-2": [205, 260],
  "ruptura": [200, 180],
  "hades-2": [280, 15],
  "chainsaw-2": [355, 20],
  "torto-arado": [18, 35],
  "duna-2": [32, 18],
  "sda": [40, 60],
  "agente-secreto": [48, 350],
  "shogun": [0, 30],
  "avesso": [6, 340],
  "the-bear": [12, 40],
  "celeste": [320, 260],
  "frieren-1": [190, 230],
  "silksong": [0, 45],
  "perfect-days": [150, 190],
  "jjk-2": [270, 320],
  "your-name": [215, 300],
  "bg3": [24, 0],
  "one-piece": [28, 200],
  "frieren-filme": [200, 240],
  "frieren-livro": [195, 215],
};

// The API sends every field; what the prototype does not show is null.
const ITEM = { originalTitle: null, pageCount: null, releaseDate: null, runtimeMinutes: null };
const CYCLE = { completionType: null, finishedOn: null, notes: null, platform: null, startedOn: null, totalPages: null };
const PROGRESS = {
  currentPage: null, minutesPlayed: null, pagesRead: null, percent: null, releasedEpisodes: null, totalEpisodes: null,
  totalPages: null, watched: null, watchedEpisodes: null,
};

const entries = [
  {id: 1, version: 1, status: "PLANNED", favorite: false, pinnedAt: "2026-12-03T12:00:00Z", awaitingRelease: false, createdAt: "2026-12-03T12:00:00Z", lastActivityAt: "2026-12-03T15:00:00Z", item: {id: 101, type: "MOVIE", title: "Ainda Estou Aqui", releaseYear: 2024, images: {cover: "/covers/ainda-estou-aqui.svg"}, platforms: []}, cycle: null, progress: {watched: false}, nextEpisode: null},
  {id: 2, version: 1, status: "IN_PROGRESS", favorite: true, pinnedAt: "2026-12-01T12:00:00Z", awaitingRelease: false, createdAt: "2026-01-10T12:00:00Z", lastActivityAt: "2026-12-06T15:00:00Z", item: {id: 102, type: "ANIME", title: "Frieren e a Jornada para o Além — 2ª temporada", releaseYear: 2026, images: {cover: "/covers/frieren-2.svg"}, platforms: []}, cycle: {id: 502, number: 1, status: "IN_PROGRESS", rating: null, version: 0}, progress: {watchedEpisodes: 5, totalEpisodes: 10, releasedEpisodes: 10}, nextEpisode: {season: 1, episode: 6}},
  {id: 3, version: 1, status: "IN_PROGRESS", favorite: true, pinnedAt: "2026-11-20T12:00:00Z", awaitingRelease: false, createdAt: "2026-11-01T12:00:00Z", lastActivityAt: "2026-12-04T15:00:00Z", item: {id: 103, type: "SERIES", title: "Ruptura", releaseYear: 2022, images: {cover: "/covers/ruptura.svg"}, platforms: []}, cycle: {id: 503, number: 1, status: "IN_PROGRESS", rating: null, version: 0}, progress: {watchedEpisodes: 13, totalEpisodes: 19, releasedEpisodes: 19}, nextEpisode: {season: 1, episode: 14}},
  {id: 4, version: 1, status: "IN_PROGRESS", favorite: true, pinnedAt: null, awaitingRelease: false, createdAt: "2025-10-01T12:00:00Z", lastActivityAt: "2026-12-06T15:00:00Z", item: {id: 104, type: "GAME", title: "Hades II", releaseYear: 2025, images: {cover: "/covers/hades-2.svg"}, platforms: ["PC", "Nintendo Switch 2"]}, cycle: {id: 504, number: 1, status: "IN_PROGRESS", rating: null, version: 0}, progress: {minutesPlayed: 1120}, nextEpisode: null},
  {id: 5, version: 1, status: "IN_PROGRESS", favorite: false, pinnedAt: null, awaitingRelease: true, createdAt: "2026-09-28T12:00:00Z", lastActivityAt: "2026-12-05T15:00:00Z", item: {id: 105, type: "ANIME", title: "Chainsaw Man — 2ª temporada", releaseYear: 2026, images: {cover: "/covers/chainsaw-2.svg"}, platforms: []}, cycle: {id: 505, number: 1, status: "IN_PROGRESS", rating: null, version: 0}, progress: {watchedEpisodes: 8, totalEpisodes: 12, releasedEpisodes: 8}, nextEpisode: null},
  {id: 6, version: 1, status: "IN_PROGRESS", favorite: false, pinnedAt: null, awaitingRelease: false, createdAt: "2026-11-01T12:00:00Z", lastActivityAt: "2026-12-05T15:00:00Z", item: {id: 106, type: "BOOK", title: "Torto Arado", releaseYear: 2019, images: {cover: "/covers/torto-arado.svg"}, platforms: []}, cycle: {id: 506, number: 1, status: "IN_PROGRESS", rating: null, version: 0}, progress: {currentPage: 112, totalPages: 264, pagesRead: 112, percent: 42}, nextEpisode: null},
  {id: 7, version: 1, status: "COMPLETED", favorite: true, pinnedAt: null, awaitingRelease: false, createdAt: "2024-03-01T12:00:00Z", lastActivityAt: "2026-12-02T15:00:00Z", item: {id: 107, type: "MOVIE", title: "Duna: Parte Dois", releaseYear: 2024, images: {cover: "/covers/duna-2.svg"}, platforms: []}, cycle: {id: 507, number: 2, status: "COMPLETED", rating: 9, version: 0}, progress: {watched: true}, nextEpisode: null},
  {id: 8, version: 1, status: "PLANNED", favorite: false, pinnedAt: null, awaitingRelease: false, createdAt: "2026-12-02T12:00:00Z", lastActivityAt: "2026-12-02T15:00:00Z", item: {id: 108, type: "BOOK", title: "O Senhor dos Anéis: A Sociedade do Anel — Edição Comemorativa de 70 Anos, com ilustrações de Alan Lee e apêndices revisados", releaseYear: 2024, images: {cover: "/covers/sda.svg"}, platforms: []}, cycle: null, progress: {currentPage: 0, totalPages: 576, pagesRead: 0, percent: 0}, nextEpisode: null},
  {id: 9, version: 1, status: "DROPPED", favorite: false, pinnedAt: null, awaitingRelease: false, createdAt: "2026-11-20T12:00:00Z", lastActivityAt: "2026-12-01T15:00:00Z", item: {id: 109, type: "MOVIE", title: "O Agente Secreto", releaseYear: 2025, images: {cover: "/covers/agente-secreto.svg"}, platforms: []}, cycle: {id: 509, number: 1, status: "DROPPED", rating: null, version: 0}, progress: {watched: false}, nextEpisode: null},
  {id: 10, version: 1, status: "PLANNED", favorite: false, pinnedAt: null, awaitingRelease: false, createdAt: "2026-11-30T12:00:00Z", lastActivityAt: "2026-11-30T15:00:00Z", item: {id: 110, type: "SERIES", title: "Xógum: A Gloriosa Saga do Japão", releaseYear: 2024, images: {cover: "/covers/shogun.svg"}, platforms: []}, cycle: null, progress: {watchedEpisodes: 0, totalEpisodes: 10, releasedEpisodes: 10}, nextEpisode: {season: 1, episode: 1}},
  {id: 11, version: 1, status: "COMPLETED", favorite: false, pinnedAt: null, awaitingRelease: false, createdAt: "2026-10-01T12:00:00Z", lastActivityAt: "2026-11-25T15:00:00Z", item: {id: 111, type: "BOOK", title: "O Avesso da Pele", releaseYear: 2020, images: {cover: "/covers/avesso.svg"}, platforms: []}, cycle: {id: 511, number: 1, status: "COMPLETED", rating: 8, version: 0}, progress: {currentPage: 192, totalPages: 192, pagesRead: 192, percent: 100}, nextEpisode: null},
  {id: 12, version: 1, status: "COMPLETED", favorite: false, pinnedAt: null, awaitingRelease: false, createdAt: "2026-10-01T12:00:00Z", lastActivityAt: "2026-11-18T15:00:00Z", item: {id: 112, type: "SERIES", title: "O Urso", releaseYear: 2022, images: {cover: "/covers/the-bear.svg"}, platforms: []}, cycle: {id: 512, number: 1, status: "COMPLETED", rating: 8, version: 0}, progress: {watchedEpisodes: 8, totalEpisodes: 8, releasedEpisodes: 8}, nextEpisode: null},
  {id: 13, version: 1, status: "COMPLETED", favorite: false, pinnedAt: null, awaitingRelease: false, createdAt: "2026-10-20T12:00:00Z", lastActivityAt: "2026-11-11T15:00:00Z", item: {id: 113, type: "GAME", title: "Celeste", releaseYear: 2018, images: {cover: "/covers/celeste.svg"}, platforms: ["PC"]}, cycle: {id: 513, number: 1, status: "COMPLETED", rating: 9, version: 0}, progress: {minutesPlayed: 640}, nextEpisode: null},
  {id: 14, version: 1, status: "COMPLETED", favorite: true, pinnedAt: null, awaitingRelease: false, createdAt: "2025-03-02T12:00:00Z", lastActivityAt: "2026-10-30T15:00:00Z", item: {id: 114, type: "ANIME", title: "Frieren e a Jornada para o Além — 1ª temporada", releaseYear: 2023, images: {cover: "/covers/frieren-1.svg"}, platforms: []}, cycle: {id: 514, number: 2, status: "COMPLETED", rating: 10, version: 0}, progress: {watchedEpisodes: 28, totalEpisodes: 28, releasedEpisodes: 28}, nextEpisode: null},
  {id: 15, version: 1, status: "PLANNED", favorite: false, pinnedAt: null, awaitingRelease: false, createdAt: "2026-10-14T12:00:00Z", lastActivityAt: "2026-10-14T15:00:00Z", item: {id: 115, type: "BOOK", title: "Quarto de Despejo: Diário de uma Favelada", releaseYear: 1960, images: {}, platforms: []}, cycle: null, progress: {currentPage: 0, totalPages: 200, pagesRead: 0, percent: 0}, nextEpisode: null},
  {id: 16, version: 1, status: "PLANNED", favorite: false, pinnedAt: null, awaitingRelease: false, createdAt: "2026-10-02T12:00:00Z", lastActivityAt: "2026-10-02T15:00:00Z", item: {id: 116, type: "GAME", title: "Hollow Knight: Silksong", releaseYear: 2025, images: {cover: "/covers/silksong.svg"}, platforms: ["PC", "PlayStation 5", "Nintendo Switch"]}, cycle: null, progress: {minutesPlayed: 0}, nextEpisode: null},
  {id: 17, version: 1, status: "PLANNED", favorite: false, pinnedAt: null, awaitingRelease: false, createdAt: "2026-09-02T12:00:00Z", lastActivityAt: "2026-09-02T15:00:00Z", item: {id: 117, type: "MOVIE", title: "Dias Perfeitos", releaseYear: 2023, images: {cover: "/covers/perfect-days.svg"}, platforms: []}, cycle: null, progress: {watched: false}, nextEpisode: null},
  {id: 18, version: 1, status: "PLANNED", favorite: false, pinnedAt: null, awaitingRelease: false, createdAt: "2026-08-14T12:00:00Z", lastActivityAt: "2026-08-14T15:00:00Z", item: {id: 118, type: "ANIME", title: "Jujutsu Kaisen — 2ª temporada", releaseYear: 2023, images: {cover: "/covers/jjk-2.svg"}, platforms: []}, cycle: null, progress: {watchedEpisodes: 0, totalEpisodes: 23, releasedEpisodes: 23}, nextEpisode: {season: 1, episode: 1}},
  {id: 19, version: 1, status: "PLANNED", favorite: false, pinnedAt: null, awaitingRelease: false, createdAt: "2026-07-11T12:00:00Z", lastActivityAt: "2026-07-11T15:00:00Z", item: {id: 119, type: "MOVIE", title: "Your Name.", releaseYear: 2016, images: {cover: "/covers/your-name.svg"}, platforms: []}, cycle: null, progress: {watched: false}, nextEpisode: null},
  {id: 20, version: 1, status: "PLANNED", favorite: false, pinnedAt: null, awaitingRelease: false, createdAt: "2026-06-18T12:00:00Z", lastActivityAt: "2026-06-18T15:00:00Z", item: {id: 120, type: "GAME", title: "Baldur's Gate 3", releaseYear: 2023, images: {cover: "/covers/bg3.svg"}, platforms: ["PC", "PlayStation 5"]}, cycle: null, progress: {minutesPlayed: 0}, nextEpisode: null},
  {id: 21, version: 1, status: "DROPPED", favorite: false, pinnedAt: null, awaitingRelease: false, createdAt: "2024-01-10T12:00:00Z", lastActivityAt: "2025-06-01T15:00:00Z", item: {id: 121, type: "ANIME", title: "One Piece", releaseYear: 1999, images: {cover: "/covers/one-piece.svg"}, platforms: []}, cycle: {id: 521, number: 1, status: "DROPPED", rating: 7, version: 0}, progress: {watchedEpisodes: 70, totalEpisodes: 77, releasedEpisodes: 77}, nextEpisode: {season: 1, episode: 71}},
] as const;

export const visualLibrary: LibraryEntry[] = entries.map((entry) => ({
  ...entry,
  item: { ...ITEM, ...entry.item, platforms: [...entry.item.platforms], images: "cover" in entry.item.images ? { cover: `${COVER_ORIGIN}${entry.item.images.cover}` } : {} },
  cycle: entry.cycle && { ...CYCLE, ...entry.cycle },
  progress: { ...PROGRESS, ...entry.progress },
}));

/** The prototype's cover: a 160° gradient between two hues with a light glow at the top right. */
function coverSvg([from, to]: [number, number]) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" preserveAspectRatio="none">
<defs><linearGradient id="g" gradientTransform="rotate(70 .5 .5)"><stop offset="0" stop-color="hsl(${from} 55% 42%)"/><stop offset="1" stop-color="hsl(${to} 60% 16%)"/></linearGradient>
<radialGradient id="r" cx=".8" cy=".1" r=".7"><stop offset="0" stop-color="hsl(${from} 80% 70% / .45)"/><stop offset=".6" stop-color="transparent"/></radialGradient></defs>
<rect width="200" height="300" fill="url(#g)"/><rect width="200" height="300" fill="url(#r)"/></svg>`;
}

/**
 * Answers Minha lista like the API: pinned first in the fixture order, `pinned=true` for the sidebar and `size` for the
 * total. `entries` replaces the library, as for the empty state; `fail` answers 503.
 */
export async function routeEntertainment(page: Page, { entries = visualLibrary, fail = false }: { entries?: LibraryEntry[]; fail?: boolean } = {}) {
  await page.route("**/visual-api/covers/*.svg", (route) => {
    const id = new URL(route.request().url()).pathname.split("/").pop()?.replace(/\.svg$/, "") ?? "";
    const cover = covers[id];
    return cover ? route.fulfill({ contentType: "image/svg+xml", body: coverSvg(cover) }) : route.abort();
  });
  await page.route("**/visual-api/entertainment/library?*", (route) => {
    if (fail) return route.fulfill({ status: 503, json: { code: "SERVICE_UNAVAILABLE" } });
    const params = new URL(route.request().url()).searchParams;
    const content = params.get("pinned") === "true" ? entries.filter((entry) => entry.pinnedAt) : entries;
    const size = Number(params.get("size") ?? 60);
    return route.fulfill({
      json: { content: content.slice(0, size), number: 0, size, totalElements: content.length, totalPages: 1, last: content.length <= size },
    });
  });
}
