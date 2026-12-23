import type { Page } from "@playwright/test";
import type { LibraryEntry, LibraryItem, LibrarySummary, PickPool, PickResult, SummaryIndicators, SummaryPeriod } from "../../src/types/entertainment";
import { routeCollectionList } from "./entertainment-collection-fixtures";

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
  "duna-1": [35, 25],
  "duna-messias": [20, 5],
  "avatar-3": [15, 190],
  "gta-6": [320, 30],
  "stranger-5": [355, 240],
  "kaiju-2": [140, 25],
  "witcher-4": [220, 0],
  "metroid-4": [100, 200],
  "zootopia-2": [90, 40],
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
  cycle: entry.cycle && { ...CYCLE, minutesPlayed: 0, quotes: 0, ...entry.cycle },
  // The card's rating is the latest one given; in these fixtures it is always the latest cycle's.
  rating: entry.cycle?.rating ?? null,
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
 * total, and the prototype's collections. `entries` replaces the library, as for the empty state; `fail` answers 503.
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
  await routeCollectionList(page);
}

/* ---------- Resumo ---------- */

/** The prototype's today: the Resumo screenshots use its clock so countdowns and "ontem" match. */
export const SUMMARY_NOW = new Date("2026-12-07T15:00:00Z");

const entryById = (id: number) => visualLibrary.find((entry) => entry.id === id)!;
const coverItem = (id: number, type: LibraryItem["type"], title: string, releaseYear: number, cover: string): LibraryItem => ({
  ...ITEM, id, type, title, releaseYear, platforms: [], images: { cover: `${COVER_ORIGIN}/covers/${cover}.svg` },
});
const dunaMessias = coverItem(122, "MOVIE", "Duna: Messias", 2026, "duna-messias");
const frierenFilme = coverItem(123, "MOVIE", "Frieren: o filme", 2027, "frieren-filme");

const indicators = (values: Omit<SummaryIndicators, "rated" | "dropped"> & { closed: number }): SummaryIndicators => {
  const { closed, ...rest } = values;
  return { ...rest, dropped: closed - values.completed, rated: values.completed };
};

const backlog = (starts: string[], planned: number[]) => starts.map((start, i) => ({ start, planned: planned[i] }));

const series = (starts: string[], values: Record<"completed" | "watchedMinutes" | "playedMinutes" | "pagesRead" | "episodes", number[]>) =>
  starts.map((start, i) => ({
    start, completed: values.completed[i], watchedMinutes: values.watchedMinutes[i], playedMinutes: values.playedMinutes[i],
    pagesRead: values.pagesRead[i], episodes: values.episodes[i],
  }));

// Notas de 1 a 10 por tipo, as concluídas de 2026 do protótipo: somam 31 e dão média 8,1.
const YEAR_RATINGS: Record<LibraryItem["type"], number[]> = {
  MOVIE: [0, 0, 0, 0, 0, 1, 2, 3, 2, 1], SERIES: [0, 0, 0, 1, 0, 0, 1, 0, 1, 1], ANIME: [0, 0, 0, 0, 0, 0, 1, 3, 2, 2],
  GAME: [0, 0, 0, 0, 0, 0, 1, 1, 2, 1], BOOK: [0, 0, 0, 0, 0, 1, 1, 2, 1, 0],
};

/** What every period shares: the stock, Continue de onde parou, the releases ahead, the recent records and, as in the
 * prototype, the genres (GENRES_TOP) and the most revisited entries (REVISITED). */
const shared = {
  inProgress: 5,
  backlog: 11,
  genres: ([
    ["FANTASY", "Fantasia", 18], ["DRAMA", "Drama", 15], ["ACTION", "Ação", 12], ["SCIENCE_FICTION", "Ficção científica", 9],
    ["ADVENTURE", "Aventura", 8], ["ROMANCE", "Romance", 5], ["COMEDY", "Comédia", 3],
  ] as const).map(([genre, label, entries]) => ({ genre, label, entries })),
  revisited: [{ entryId: 14, item: entryById(14).item, cycles: 2 }, { entryId: 7, item: entryById(7).item, cycles: 2 }],
  continueItems: [
    { entry: entryById(2), upcomingEpisode: null, upcomingOn: null, lastSession: null },
    { entry: entryById(3), upcomingEpisode: null, upcomingOn: null, lastSession: null },
    { entry: entryById(4), upcomingEpisode: null, upcomingOn: null, lastSession: { minutes: 90, platform: "PC", playedOn: "2026-12-06" } },
    { entry: entryById(5), upcomingEpisode: { season: 1, episode: 9 }, upcomingOn: "2026-12-12", lastSession: null },
    { entry: entryById(6), upcomingEpisode: null, upcomingOn: null, lastSession: null },
  ],
  upcoming: [
    { entryId: 5, item: entryById(5).item, date: "2026-12-12", episode: { season: 1, episode: 9 } },
    { entryId: 22, item: dunaMessias, date: "2026-12-18", episode: null },
    { entryId: 8, item: entryById(8).item, date: "2027-02-10", episode: null },
    { entryId: 23, item: frierenFilme, date: "2027-03-05", episode: null },
  ],
  activity: ([
    [2, { id: 1, type: "EPISODE", occurredOn: "2026-12-06", createdAt: "2026-12-07T01:41:00Z", season: 1, episode: 5 }],
    [2, { id: 13, type: "EPISODE", occurredOn: "2026-12-06", createdAt: "2026-12-07T00:55:00Z", season: 1, episode: 4 }],
    [4, { id: 2, type: "GAME_SESSION", occurredOn: "2026-12-06", createdAt: "2026-12-06T23:10:00Z", minutes: 90, platform: "PC" }],
    [5, { id: 3, type: "EPISODE", occurredOn: "2026-12-05", createdAt: "2026-12-06T02:02:00Z", season: 1, episode: 8 }],
    [6, { id: 4, type: "READING_SESSION", occurredOn: "2026-12-05", createdAt: "2026-12-06T00:15:00Z", startPage: 80, endPage: 112 }],
  ] as const).map(([entryId, record]) => ({
    entryId,
    item: entryById(entryId).item,
    record: {
      endPage: null, episode: null, fromStatus: null, minutes: null, platform: null, rating: null, season: null, startPage: null,
      toStatus: null, ...record,
    } as unknown as LibrarySummary["activity"][number]["record"],
  })),
};

const december = Array.from({ length: 7 }, (_, i) => `2026-12-0${i + 1}`);
const months = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}-01`);

/** The prototype's Resumo by period: December 1–7, 2026 by month, and the whole history by year. */
export const visualSummary: Record<SummaryPeriod, LibrarySummary> = {
  MONTH: {
    ...shared,
    period: "MONTH", from: "2026-12-01", to: "2026-12-07",
    indicators: indicators({ completed: 2, closed: 3, watchedMinutes: 454, playedMinutes: 135, pagesRead: 88, episodes: 14, averageRating: 9, completionRate: 67 }),
    previous: {
      from: "2026-11-01", to: "2026-11-07",
      indicators: indicators({ completed: 1, closed: 2, watchedMinutes: 382, playedMinutes: 240, pagesRead: 64, episodes: 11, averageRating: 8.5, completionRate: 50 }),
    },
    timeline: series(december, {
      completed: [0, 1, 0, 0, 1, 0, 0], watchedMinutes: [62, 0, 95, 48, 110, 41, 98], playedMinutes: [0, 0, 45, 0, 0, 90, 0],
      pagesRead: [0, 12, 0, 24, 32, 0, 20], episodes: [2, 1, 3, 2, 3, 1, 2],
    }),
    backlogTimeline: backlog(december, [12, 12, 13, 12, 12, 11, 11]),
    completedByType: [{ type: "MOVIE", count: 1 }, { type: "SERIES", count: 1 }],
    ratings: [{ rating: 9, type: "MOVIE", count: 1 }, { rating: 9, type: "SERIES", count: 1 }],
  },
  YEAR: {
    ...shared,
    period: "YEAR", from: "2026-01-01", to: "2026-12-07",
    indicators: indicators({ completed: 31, closed: 38, watchedMinutes: 8770, playedMinutes: 5080, pagesRead: 2416, episodes: 212, averageRating: 8.1, completionRate: 82 }),
    previous: {
      from: "2025-01-01", to: "2025-12-07",
      indicators: indicators({ completed: 18, closed: 24, watchedMinutes: 6100, playedMinutes: 4100, pagesRead: 1800, episodes: 170, averageRating: 7.8, completionRate: 75 }),
    },
    timeline: series(months, {
      completed: [2, 3, 4, 1, 3, 2, 4, 2, 3, 4, 1, 2],
      watchedMinutes: [720, 560, 640, 800, 880, 720, 960, 800, 640, 720, 876, 454],
      playedMinutes: [542, 406, 339, 271, 474, 610, 677, 406, 339, 474, 407, 135],
      pagesRead: [218, 194, 242, 170, 218, 267, 194, 242, 218, 170, 195, 88],
      episodes: [15, 13, 17, 19, 23, 17, 21, 19, 15, 17, 22, 14],
    }),
    // BACKLOG_EVOLUTION of the prototype from July on.
    backlogTimeline: backlog(months, [4, 5, 5, 6, 6, 8, 7, 9, 10, 13, 12, 11]),
    completedByType: [{ type: "MOVIE", count: 9 }, { type: "SERIES", count: 4 }, { type: "ANIME", count: 8 }, { type: "GAME", count: 5 }, { type: "BOOK", count: 5 }],
    ratings: Object.entries(YEAR_RATINGS).flatMap(([type, counts]) =>
      counts.flatMap((count, i) => (count ? [{ rating: i + 1, type: type as LibraryItem["type"], count }] : []))),
  },
  ALL: {
    ...shared,
    period: "ALL", from: "2023-01-01", to: "2026-12-07",
    indicators: indicators({ completed: 74, closed: 94, watchedMinutes: 24120, playedMinutes: 18680, pagesRead: 6820, episodes: 688, averageRating: 7.9, completionRate: 79 }),
    previous: null,
    timeline: series(["2023-01-01", "2024-01-01", "2025-01-01", "2026-01-01"], {
      completed: [9, 16, 18, 31], watchedMinutes: [4100, 5150, 6100, 8770], playedMinutes: [5200, 4300, 4100, 5080],
      pagesRead: [1100, 1504, 1800, 2416], episodes: [140, 166, 170, 212],
    }),
    backlogTimeline: backlog(["2023-01-01", "2024-01-01", "2025-01-01", "2026-01-01"], [3, 6, 8, 11]),
    completedByType: [{ type: "MOVIE", count: 23 }, { type: "SERIES", count: 11 }, { type: "ANIME", count: 18 }, { type: "GAME", count: 11 }, { type: "BOOK", count: 11 }],
    ratings: Object.entries(YEAR_RATINGS).flatMap(([type, counts]) =>
      counts.flatMap((count, i) => (count ? [{ rating: i + 1, type: type as LibraryItem["type"], count: count * 2 }] : []))),
  },
};

/** An account with nothing in the library yet. */
export const blankSummary: LibrarySummary = {
  ...visualSummary.MONTH,
  inProgress: 0, backlog: 0, continueItems: [], upcoming: [], activity: [], completedByType: [], ratings: [], previous: null,
  genres: [], revisited: [], backlogTimeline: visualSummary.MONTH.backlogTimeline.map((point) => ({ ...point, planned: 0 })),
  indicators: { completed: 0, dropped: 0, rated: 0, watchedMinutes: 0, playedMinutes: 0, pagesRead: 0, episodes: 0, averageRating: null, completionRate: null },
  timeline: visualSummary.MONTH.timeline.map((point) => ({ ...point, completed: 0, watchedMinutes: 0, playedMinutes: 0, pagesRead: 0, episodes: 0 })),
};

/** Answers the Resumo by `period`; `summary` replaces every period, `fail` answers 503 and `hold` never answers. */
export async function routeSummary(page: Page, { summary, fail = false, hold = false }: { summary?: LibrarySummary; fail?: boolean; hold?: boolean } = {}) {
  await page.route("**/visual-api/entertainment/summary?*", (route) => {
    if (hold) return;
    if (fail) return route.fulfill({ status: 503, json: { code: "SERVICE_UNAVAILABLE" } });
    const period = (new URL(route.request().url()).searchParams.get("period") ?? "MONTH") as SummaryPeriod;
    return route.fulfill({ json: summary ?? visualSummary[period] });
  });
}

/* ---------- Escolher o que consumir ---------- */

const GENRES = ["Ação", "Animação", "Aventura", "Biografia", "Comédia", "Drama", "Estratégia", "Fantasia", "Ficção científica", "Guerra",
  "História", "Indie", "Literatura brasileira", "Metroidvania", "Mistério", "Plataforma", "Roguelike", "Romance", "RPG", "Terror", "Thriller"];
const byId = (id: number) => visualLibrary.find((entry) => entry.id === id)!;

/**
 * The prototype's draw with its opening filters (movies and anime, Fantasia, up to 60 min): Frieren season 2 and Jujutsu
 * Kaisen season 2 pass, with the prototype's chip counts. Any other filter leaves the planned and in-progress entries.
 */
function poolFor(params: URLSearchParams): PickPool {
  const example = params.has("maxMinutes") && params.getAll("genre").includes("Fantasia");
  const counts: Record<string, number> = example ? { "Ação": 2, "Animação": 3, "Aventura": 1, Fantasia: 2, Terror: 1 } : { "Ação": 3, "Animação": 6, Fantasia: 4, Drama: 3, RPG: 2 };
  const preview = (example ? [2, 18] : [1, 2, 3]).map((id) => byId(id).item);
  return {
    eligible: example ? 2 : 12,
    preview,
    types: example
      ? [{ type: "MOVIE", count: 0 }, { type: "SERIES", count: 0 }, { type: "ANIME", count: 2 }, { type: "GAME", count: 0 }, { type: "BOOK", count: 0 }]
      : [{ type: "MOVIE", count: 3 }, { type: "SERIES", count: 2 }, { type: "ANIME", count: 3 }, { type: "GAME", count: 2 }, { type: "BOOK", count: 2 }],
    statuses: [{ status: "PLANNED", count: example ? 1 : 7 }, { status: "IN_PROGRESS", count: example ? 1 : 5 },
      { status: "COMPLETED", count: 0 }, { status: "DROPPED", count: 0 }],
    genres: GENRES.map((value) => ({ value, count: counts[value] ?? 0 })),
    platforms: [{ value: "Nintendo Switch 2", count: 1 }, { value: "PC", count: 2 }, { value: "PlayStation 5", count: 1 }],
  };
}

/** Frieren season 2, next episode 6 of 24 min, drawn between the two eligible entries. */
export const visualPick: PickResult = {
  entry: byId(2), minutes: 24, episode: { season: 1, episode: 6 }, repeated: false, eligible: 2, reel: [byId(18).item],
};

/** Answers the pool and the draw; `empty` leaves nothing eligible, `fail` answers 503 to the pool, `hold` never answers it. */
export async function routePick(page: Page, { empty = false, fail = false, hold = false }: { empty?: boolean; fail?: boolean; hold?: boolean } = {}) {
  await page.route("**/visual-api/entertainment/pick/pool?*", (route) => {
    if (hold) return;
    if (fail) return route.fulfill({ status: 503, json: { code: "SERVICE_UNAVAILABLE" } });
    const pool = poolFor(new URL(route.request().url()).searchParams);
    return route.fulfill({ json: empty ? { ...pool, eligible: 0, preview: [] } : pool });
  });
  await page.route("**/visual-api/entertainment/pick?*", (route) => route.fulfill({ json: visualPick }));
}
