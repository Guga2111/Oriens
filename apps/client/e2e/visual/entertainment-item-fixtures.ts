import type { Page } from "@playwright/test";
import type { BookQuote, ConsumptionRecord, EpisodeGuide, LibraryEntryDetail, RelatedContent, RelatedWork, WatchProviders } from "../../src/types/entertainment";
import { visualLibrary } from "./entertainment-fixtures";

/**
 * Item pages of the prototype (docs/plans/prototypes/lazer.html, 8 Dec 2026): Ruptura, Chainsaw Man, Hades II, Torto
 * Arado and Duna: Parte Dois with the prototype's texts, episodes, sessions and dates. Banners are the prototype's
 * backdrop gradients, served as SVG.
 */
const ORIGIN = "http://127.0.0.1:4179/visual-api";

const hues: Record<string, [number, number]> = {
  "ruptura": [200, 180], "chainsaw-2": [355, 20], "hades-2": [280, 15], "torto-arado": [18, 35], "duna-2": [32, 18],
};

const MEDIA = {
  description: null, edition: null, externalRating: null, isbn: null, originalTitle: null, pageCount: null, platforms: [],
  ref: { provider: "fixture", externalId: "1" }, releaseDate: null, runtimeMinutes: null, seasons: [], sourceUrl: null,
  authors: [], genres: [], stores: [], timeToBeat: { mainStoryMinutes: null, completionMinutes: null },
  bookOffer: { saleability: null, buyUrl: null, viewability: null, readerUrl: null, formats: [] }, fetchedAt: "2026-11-30T12:00:00Z",
};
const RECORD = {
  createdAt: "2026-11-30T12:00:00Z", endPage: null, episode: null, fromStatus: null, minutes: null, platform: null,
  rating: null, season: null, startPage: null, toStatus: null,
};

const images = (slug: string, banner = true) => ({
  cover: `${ORIGIN}/covers/${slug}.svg`, coverLarge: `${ORIGIN}/covers/${slug}.svg`, banner: banner ? `${ORIGIN}/banners/${slug}.svg` : null,
});

let recordId = 9000;
const episodes = (season: number, numbers: number[], occurredOn: string): ConsumptionRecord[] =>
  numbers.map((episode) => ({ ...RECORD, id: recordId++, type: "EPISODE", season, episode, occurredOn }));

/** Weekly episodes from `start`, as the prototype's eps(): released ones dated, the next three unreleased dated too. */
function weekly(count: number, start: string, runtime: number, released: number, titles: string[] = []) {
  const base = new Date(`${start}T12:00:00Z`);
  return Array.from({ length: count }, (_, i) => {
    const day = new Date(base);
    day.setUTCDate(base.getUTCDate() + i * 7);
    return {
      number: i + 1, title: titles[i] ?? `Episódio ${i + 1}`, airDate: i < released + 3 ? day.toISOString().slice(0, 10) : null,
      runtimeMinutes: runtime, released: i < released,
    };
  });
}

const entryOf = (id: number) => {
  const entry = visualLibrary.find((item) => item.id === id);
  if (!entry) throw new Error(`No fixture entry ${id}`);
  return entry;
};

const ruptura: LibraryEntryDetail = {
  entry: {
    ...entryOf(3),
    item: { ...entryOf(3).item, images: images("ruptura"), runtimeMinutes: 52 },
    cycle: { ...entryOf(3).cycle!, startedOn: "2026-11-01", notes: "Rever o episódio 7 da T1 antes do final." },
    nextEpisode: { season: 2, episode: 5 },
  },
  media: {
    ...MEDIA, id: 103, type: "SERIES", title: "Ruptura", originalTitle: "Severance", releaseDate: "2022-02-18", releaseYear: 2022,
    images: images("ruptura"), genres: ["Drama", "Mistério", "Ficção científica"], externalRating: 8.4, runtimeMinutes: 52,
    description: "Funcionários da Lumon passam por um procedimento que separa as memórias do trabalho das da vida pessoal. Mark começa a desconfiar do que acontece no andar de refinamento de macrodados.",
    seasons: [
      { number: 0, episodeCount: 2, releasedCount: 2, nextEpisodeDate: null },
      { number: 1, episodeCount: 9, releasedCount: 9, nextEpisodeDate: null },
      { number: 2, episodeCount: 10, releasedCount: 10, nextEpisodeDate: null },
    ],
  },
  records: [...episodes(1, [1, 2, 3, 4, 5, 6, 7, 8, 9], "2026-11-10"), ...episodes(2, [1, 2, 3, 4], "2026-12-04")],
  cycles: [],
};

const rupturaGuide: EpisodeGuide = {
  seasons: [
    { number: 0, episodes: weekly(2, "2025-01-10", 12, 2, ["Bastidores da Lumon", "Treinamento de integração"]) },
    { number: 1, episodes: weekly(9, "2022-02-18", 55, 9, ["Bom dia, Hélio", "Meia-vida", "Na Perpetuidade", "O você que você é", "Os grimes de Mammalians Nurturable", "Esconde e esconde", "Os desafios de Defiant Jazz", "O que é para sempre", "Nós somos nós"]) },
    { number: 2, episodes: weekly(10, "2025-01-17", 50, 10, ["Olá, Ms. Cobel", "Adeus, Mrs. Selvig", "Quem é o Alvo?", "O Você Sombrio", "Trojan Horse", "Atenciosamente, Irving", "Chikhai Bardo", "Doce Vitríolo", "O after-hours", "Cold Harbor"]) },
  ],
};

const chainsaw: LibraryEntryDetail = {
  entry: {
    ...entryOf(5),
    item: { ...entryOf(5).item, images: images("chainsaw-2"), runtimeMinutes: 24 },
    cycle: { ...entryOf(5).cycle!, startedOn: "2026-10-17" },
  },
  media: {
    ...MEDIA, id: 105, type: "ANIME", title: "Chainsaw Man — 2ª temporada", originalTitle: "Chainsaw Man", releaseDate: "2026-10-03",
    releaseYear: 2026, images: images("chainsaw-2"), genres: ["Animação", "Ação", "Terror"], externalRating: 8.6, runtimeMinutes: 24,
    description: "Denji tenta levar uma vida normal enquanto a Segurança Pública caça o Diabo Arma. A temporada adapta o arco da Reze até o começo da guerra.",
    seasons: [{ number: 1, episodeCount: 12, releasedCount: 8, nextEpisodeDate: "2026-12-12" }],
  },
  records: episodes(1, [1, 2, 3, 4, 5, 6, 7, 8], "2026-12-05"),
  cycles: [],
};

const chainsawGuide: EpisodeGuide = { seasons: [{ number: 1, episodes: weekly(12, "2026-10-17", 24, 8) }] };

const session = (occurredOn: string, minutes: number, platform: string): ConsumptionRecord =>
  ({ ...RECORD, id: recordId++, type: "GAME_SESSION", occurredOn, minutes, platform });

const hades: LibraryEntryDetail = {
  entry: { ...entryOf(4), item: { ...entryOf(4).item, images: images("hades-2") }, cycle: { ...entryOf(4).cycle!, startedOn: "2025-10-01" } },
  media: {
    ...MEDIA, id: 104, type: "GAME", title: "Hades II", originalTitle: "Hades II", releaseDate: "2025-09-25", releaseYear: 2025,
    images: images("hades-2"), genres: ["Roguelike", "Ação", "RPG"], externalRating: 9.0, platforms: ["PC", "Nintendo Switch 2"],
    stores: [
      { store: "STEAM", url: "https://store.steampowered.com/app/1145350" },
      { store: "EPIC_GAMES", url: "https://store.epicgames.com/p/hades-ii" },
      { store: "NINTENDO", url: "https://www.nintendo.com/us/store/products/hades-ii-switch-2/" },
    ],
    timeToBeat: { mainStoryMinutes: 1800, completionMinutes: 5700 },
    description: "Melinoë, princesa do Submundo, enfrenta Cronos, o Titã do Tempo, com a ajuda da bruxaria e dos deuses do Olimpo.",
  },
  records: [session("2026-12-06", 90, "PC"), session("2026-12-03", 45, "PC"), session("2026-11-29", 120, "Nintendo Switch 2"), session("2026-11-22", 75, "PC")],
  cycles: [],
};

const reading = (occurredOn: string, startPage: number, endPage: number): ConsumptionRecord =>
  ({ ...RECORD, id: recordId++, type: "READING_SESSION", occurredOn, startPage, endPage });

const torto: LibraryEntryDetail = {
  entry: { ...entryOf(6), item: { ...entryOf(6).item, images: images("torto-arado", false) }, cycle: { ...entryOf(6).cycle!, startedOn: "2026-11-20", totalPages: 264 } },
  media: {
    ...MEDIA, id: 106, type: "BOOK", title: "Torto Arado", originalTitle: "Torto Arado", releaseDate: "2019-08-01", releaseYear: 2019,
    images: images("torto-arado", false), genres: ["Romance", "Literatura brasileira"], pageCount: 264, isbn: "978-6580309313",
    edition: "Todavia", authors: ["Itamar Vieira Junior"], sourceUrl: "https://books.google.com/books?id=fixture",
    bookOffer: { ...MEDIA.bookOffer, saleability: "FOR_SALE", buyUrl: "https://play.google.com/store/books/details?id=fixture" },
    description: "No sertão da Chapada Diamantina, as irmãs Bibiana e Belonísia carregam uma ferida de infância que mudará a vida das duas e da fazenda Água Negra.",
  },
  records: [reading("2026-12-05", 80, 112), reading("2026-11-28", 24, 80), reading("2026-11-20", 0, 24)],
  cycles: [],
};

const duna: LibraryEntryDetail = {
  entry: {
    ...entryOf(7), item: { ...entryOf(7).item, images: images("duna-2"), runtimeMinutes: 166 },
    cycle: { ...entryOf(7).cycle!, startedOn: "2026-12-02", finishedOn: "2026-12-02" },
  },
  media: {
    ...MEDIA, id: 107, type: "MOVIE", title: "Duna: Parte Dois", originalTitle: "Dune: Part Two", releaseDate: "2024-02-29", releaseYear: 2024,
    images: images("duna-2"), genres: ["Ficção científica", "Aventura"], externalRating: 8.2, runtimeMinutes: 166,
    description: "Paul Atreides se une a Chani e aos Fremen numa guerra de vingança contra os conspiradores que destruíram a família dele.",
  },
  records: [{ ...RECORD, id: recordId++, type: "WATCH", occurredOn: "2026-12-02" }],
  cycles: [],
};
// Every other item is on its first cycle; Hades II played 5 h 30 min in it.
hades.entry.cycle = { ...hades.entry.cycle!, minutesPlayed: 330 };
for (const detail of [ruptura, chainsaw, hades, torto]) detail.cycles = [detail.entry.cycle!];

// Duna was watched twice in the prototype: in the cinema with an 8 and again with a 9.
duna.cycles = [
  { ...duna.entry.cycle!, id: 517, number: 1, startedOn: "2024-03-09", finishedOn: "2024-03-09", rating: 8, notes: "Vi no cinema, em IMAX." },
  duna.entry.cycle!,
];

/** Duna right after Reassistir: the 3rd cycle opened from zero today, the earlier two kept with their ratings. */
export const dunaRewatched: LibraryEntryDetail = {
  entry: {
    ...duna.entry, version: 2, status: "IN_PROGRESS", lastActivityAt: "2026-12-07T15:00:00Z", progress: { ...duna.entry.progress, watched: false },
    cycle: { ...duna.entry.cycle!, id: 527, number: 3, status: "IN_PROGRESS", startedOn: "2026-12-07", finishedOn: null, rating: null },
  },
  media: duna.media,
  records: [{ ...RECORD, id: recordId++, type: "STATUS", fromStatus: "PLANNED", toStatus: "IN_PROGRESS", occurredOn: "2026-12-07" }],
  cycles: [],
};
dunaRewatched.cycles = [...duna.cycles, dunaRewatched.entry.cycle!];

export const visualItems: Record<number, LibraryEntryDetail> = { 3: ruptura, 4: hades, 5: chainsaw, 6: torto, 7: duna };
const guides: Record<number, EpisodeGuide> = { 3: rupturaGuide, 5: chainsawGuide };

const watchPage = (path: string) => `https://www.themoviedb.org/${path}/watch?locale=BR`;
/** The prototype's services (WHERE) under the names TMDB gives them. */
export const visualWatch: Record<number, WatchProviders> = {
  3: { url: watchPage("tv/95396-severance"), offers: [{ kind: "SUBSCRIPTION", providers: ["Apple TV Plus"] }] },
  5: { url: watchPage("tv/114410-chainsaw-man"), offers: [{ kind: "SUBSCRIPTION", providers: ["Netflix"] }] },
  7: {
    url: watchPage("movie/693134-dune-part-two"),
    offers: [{ kind: "SUBSCRIPTION", providers: ["HBO Max", "Amazon Prime Video"] }, { kind: "RENT", providers: ["Apple TV", "Google Play Movies"] }],
  },
};
const relatedWork = (relation: RelatedWork["relation"], type: RelatedWork["item"]["type"], title: string, releaseYear: number | null, cover: string | null, entryId?: number, current = false): RelatedWork => ({
  relation, current,
  item: {
    ref: { provider: "tmdb", externalId: `${type}:${title}` }, type, title, originalTitle: null, releaseYear, authors: [], sourceUrl: null, externalRating: null,
    images: cover ? { cover: `${ORIGIN}/covers/${cover}.svg` } : {}, entry: entryId ? entryOf(entryId) : null,
  } as RelatedWork["item"],
});
const trailers = (...titles: string[]) => titles.map((title, i) => ({ title, url: `https://www.youtube.com/watch?v=fixture-${String(i).padStart(3, "0")}` }));
/** The prototype's franchise and related works, with its trailers. */
export const visualRelated: Record<number, RelatedContent> = {
  3: {
    works: [relatedWork("RECOMMENDATION", "SERIES", "O Urso", 2022, "the-bear", 12), relatedWork("RECOMMENDATION", "SERIES", "Xógum: A Gloriosa Saga do Japão", 2024, "shogun", 10)],
    trailers: trailers("Trailer da temporada 2", "Trailer da temporada 1"),
  },
  7: {
    works: [
      relatedWork("FRANCHISE", "MOVIE", "Duna", 2021, "duna-1"), relatedWork("FRANCHISE", "MOVIE", "Duna: Parte Dois", 2024, "duna-2", 7, true),
      relatedWork("FRANCHISE", "MOVIE", "Duna: Messias", 2026, "duna-messias"),
    ],
    trailers: trailers("Trailer oficial 3", "Trailer oficial 2", "Teaser"),
  },
};
/** An anime's relations: a season under way, one outside the list, long titles without cover or year and a long trailer. */
export const crowdedRelated: RelatedContent = {
  works: [
    relatedWork("PREVIOUS_SEASON", "ANIME", "Frieren e a Jornada para o Além — 2ª temporada", 2026, "frieren-2", 2),
    relatedWork("NEXT_SEASON", "ANIME", "Frieren e a Jornada para o Além — 3ª temporada", 2027, "frieren-1"),
    relatedWork("ANIME_MOVIE", "MOVIE", "Um filme com o título comprido demais para caber em duas linhas do cartão, que por isso termina em reticências antes de empurrar o estado da obra", null, null),
    relatedWork("ANIME_MOVIE", "MOVIE", "Umtítulosemespaçosquenãoteriaondequebraralinhadocartãodaobrarelacionada", 2025, null),
  ],
  trailers: trailers("Trailer oficial da segunda temporada com um título comprido, dublado e legendado em português do Brasil", "Teaser"),
};

/** Every kind at once, services without a mark, enough of them to wrap and a name longer than the column. */
export const crowdedWatch: WatchProviders = {
  url: watchPage("movie/693134-dune-part-two"),
  offers: [
    { kind: "SUBSCRIPTION", providers: ["Netflix", "Netflix Standard with Ads", "Amazon Prime Video", "Globoplay", "Telecine Amazon Channel", "Claro tv+", "Crunchyroll Amazon Channel", "Serviço de streaming com um nome comprido demais para caber numa linha só da coluna do detalhe, que por isso termina em reticências antes da borda"] },
    { kind: "FREE", providers: ["Libreflix"] },
    { kind: "ADS", providers: ["Pluto TV", "Mercado Play"] },
    { kind: "RENT", providers: ["Apple TV", "Amazon Video"] },
    { kind: "BUY", providers: ["Apple TV", "Google Play Movies"] },
  ],
};

/** The prototype's quotes of Torto Arado, with the page and the day the prototype does not draw. */
export const visualQuotes: BookQuote[] = [
  { id: 71, version: 0, cycleId: torto.entry.cycle!.id, cycleNumber: 1, text: "“Sem a terra, a gente não é nada.”", page: 96, quotedOn: "2026-12-05" },
  { id: 72, version: 0, cycleId: torto.entry.cycle!.id, cycleNumber: 1, text: "“Havia coisas que não se podia contar.”", page: null, quotedOn: "2026-11-28" },
];
const bookWith = (media: Partial<LibraryEntryDetail["media"]>): LibraryEntryDetail => ({ ...torto, media: { ...torto.media, ...media } });
/** A book with a sample and both formats, and one Google does not sell. */
export const readableBook = bookWith({
  bookOffer: { ...torto.media.bookOffer, viewability: "PARTIAL", readerUrl: "https://play.google.com/books/reader?id=fixture", formats: ["EPUB", "PDF"] },
});
export const unsoldBook = bookWith({ bookOffer: { ...MEDIA.bookOffer, saleability: "NOT_FOR_SALE" } });
/** Torto Arado read again: the 2nd cycle, still on page 0, already holds two quotes. */
export const rereadBook: LibraryEntryDetail = {
  ...torto, records: [],
  entry: {
    ...torto.entry, progress: { ...torto.entry.progress, currentPage: 0, pagesRead: 0, percent: 0 },
    cycle: { ...torto.entry.cycle!, id: 526, number: 2, startedOn: "2026-12-07", quotes: 2 },
  },
  cycles: [],
};
rereadBook.cycles = [{ ...torto.entry.cycle!, status: "COMPLETED", finishedOn: "2026-12-06" }, rereadBook.entry.cycle!];

const gameWith = (media: Partial<LibraryEntryDetail["media"]>): LibraryEntryDetail => ({ ...hades, media: { ...hades.media, ...media } });
/** Every store, so many platforms that they wrap, one longer than the column, and only the time to 100%. */
export const crowdedGame = gameWith({
  stores: (["STEAM", "EPIC_GAMES", "GOG", "PLAYSTATION", "XBOX", "MICROSOFT", "NINTENDO", "APP_STORE", "GOOGLE_PLAY", "META_QUEST"] as const)
    .map((store) => ({ store, url: `https://store.example/${store}` })),
  platforms: ["PC (Microsoft Windows)", "Mac", "Linux", "PlayStation 5", "Xbox Series X|S", "Nintendo Switch 2", "Plataforma com um nome comprido demais para caber numa linha só da coluna do detalhe, que por isso termina em reticências antes da borda"],
  timeToBeat: { mainStoryMinutes: null, completionMinutes: 5700 },
});
/** Without a time to beat, and without anything to show. */
export const gameWithoutTime = gameWith({ timeToBeat: { mainStoryMinutes: null, completionMinutes: null } });
export const gameWithoutData = gameWith({ stores: [], platforms: [], timeToBeat: { mainStoryMinutes: null, completionMinutes: null } });

/** The backdrop of the prototype's item page: a 200° gradient with two soft glows. */
function bannerSvg([from, to]: [number, number]) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" preserveAspectRatio="none">
<defs><linearGradient id="g" gradientTransform="rotate(110 .5 .5)"><stop offset="0" stop-color="hsl(${to} 45% 30%)"/><stop offset=".5" stop-color="hsl(${from} 40% 24%)"/><stop offset="1" stop-color="hsl(${to} 55% 10%)"/></linearGradient>
<radialGradient id="a" cx=".22" cy=".75" r=".6"><stop offset="0" stop-color="hsl(${from} 65% 55% / .45)"/><stop offset="1" stop-color="transparent"/></radialGradient>
<radialGradient id="b" cx=".85" cy=".15" r=".45"><stop offset="0" stop-color="hsl(${to} 70% 60% / .3)"/><stop offset="1" stop-color="transparent"/></radialGradient></defs>
<rect width="320" height="180" fill="url(#g)"/><rect width="320" height="180" fill="url(#a)"/><rect width="320" height="180" fill="url(#b)"/></svg>`;
}

/**
 * Answers the item page like the API: the entry detail and, for series and anime, the episode guide. `guide: "fail"`
 * answers the guide with 503 (source down, snapshot still readable); `detail: "fail"` the detail itself; `detail:
 * "slow"` never answers, for the loading state. `watch`
 * replaces where every title can be watched, `related` its franchise and trailers and `quotes` the quotes of the books; "fail" answers them with 503.
 */
export async function routeEntertainmentItem(page: Page, { guide = "ok", detail = "ok", watch, related, quotes = visualQuotes }: { guide?: "ok" | "fail"; detail?: "ok" | "fail" | "slow"; watch?: WatchProviders | "fail"; related?: RelatedContent | "fail"; quotes?: BookQuote[] | "fail" } = {}) {
  await page.route(/\/visual-api\/entertainment\/library\/\d+\/quotes\?/, (route) => (quotes === "fail"
    ? route.fulfill({ status: 503, json: { code: "TEMPORARILY_UNAVAILABLE" } })
    : route.fulfill({ json: { content: quotes, number: 0, size: 20, totalElements: quotes.length, totalPages: 1, first: true, last: true } })));
  await page.route("**/visual-api/banners/*.svg", (route) => {
    const id = new URL(route.request().url()).pathname.split("/").pop()?.replace(/\.svg$/, "") ?? "";
    return hues[id] ? route.fulfill({ contentType: "image/svg+xml", body: bannerSvg(hues[id]) }) : route.abort();
  });
  await page.route(/\/visual-api\/entertainment\/library\/\d+\/watch-providers$/, (route) => {
    if (watch === "fail") return route.fulfill({ status: 503, json: { code: "TEMPORARILY_UNAVAILABLE", message: "A fonte de onde assistir está indisponível no momento. Tente de novo." } });
    const id = Number(new URL(route.request().url()).pathname.match(/library\/(\d+)/)?.[1]);
    const found = watch ?? visualWatch[id];
    return found ? route.fulfill({ json: found }) : route.fulfill({ status: 404, json: { code: "NOT_FOUND" } });
  });
  await page.route(/\/visual-api\/entertainment\/library\/\d+\/related$/, (route) => {
    if (related === "fail") return route.fulfill({ status: 503, json: { code: "TEMPORARILY_UNAVAILABLE", message: "A fonte da franquia e dos trailers está indisponível no momento. Tente de novo." } });
    const id = Number(new URL(route.request().url()).pathname.match(/library\/(\d+)/)?.[1]);
    return route.fulfill({ json: related ?? visualRelated[id] ?? { works: [], trailers: [] } });
  });
  await page.route(/\/visual-api\/entertainment\/library\/\d+(\/episodes)?$/, (route) => {
    const [, id, sub] = new URL(route.request().url()).pathname.match(/library\/(\d+)(\/episodes)?$/) ?? [];
    if (sub) {
      const found = guides[Number(id)];
      if (guide === "fail") return route.fulfill({ status: 503, json: { code: "TEMPORARILY_UNAVAILABLE", message: "A fonte dos episódios está indisponível no momento. Tente de novo." } });
      return found ? route.fulfill({ json: found }) : route.fulfill({ status: 404, json: { code: "NOT_FOUND" } });
    }
    if (detail === "slow") return undefined;
    if (detail === "fail") return route.fulfill({ status: 503, json: { code: "TEMPORARILY_UNAVAILABLE" } });
    const found = visualItems[Number(id)];
    return found ? route.fulfill({ json: found }) : route.fulfill({ status: 404, json: { code: "NOT_FOUND", message: "Item da biblioteca não encontrado." } });
  });
}
