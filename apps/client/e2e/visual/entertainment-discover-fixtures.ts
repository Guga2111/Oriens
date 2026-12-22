import type { Page } from "@playwright/test";
import type { DiscoverCapabilities, DiscoverSource, MediaGenre, SearchItem } from "../../src/types/entertainment";
import { COVER_ORIGIN, visualLibrary } from "./entertainment-fixtures";

/**
 * Descobrir of the prototype (docs/plans/prototypes/lazer.html, 8 Dec 2026): its first 12 movies and series, five of
 * them already in the library, under Anos 2020, Fantasia, Nota TMDB from 6 and up to 180 minutes.
 */
const label: Partial<Record<MediaGenre, string>> = {
  ACTION: "Ação", ADVENTURE: "Aventura", ANIMATION: "Animação", COMEDY: "Comédia", CRIME: "Crime", DOCUMENTARY: "Documentário",
  DRAMA: "Drama", FAMILY: "Família", FANTASY: "Fantasia", HISTORY: "História", HORROR: "Terror", MUSIC: "Música",
  MYSTERY: "Mistério", ROMANCE: "Romance", SCIENCE_FICTION: "Ficção científica", THRILLER: "Thriller", WAR: "Guerra", WESTERN: "Faroeste", POETRY: "Poesia",
};
const genres = (ids: MediaGenre[]) => ids.map((id) => ({ id, label: label[id] ?? id }));
const MOVIE_GENRES = genres(["ACTION", "ADVENTURE", "ANIMATION", "COMEDY", "CRIME", "DOCUMENTARY", "DRAMA", "FAMILY", "FANTASY",
  "HISTORY", "HORROR", "MUSIC", "MYSTERY", "ROMANCE", "SCIENCE_FICTION", "THRILLER", "WAR", "WESTERN"]);
const tmdb: DiscoverCapabilities = {
  genres: MOVIE_GENRES, singleGenre: false, genreRequired: false, decades: true,
  ageRatings: ["L", "AGE_10", "AGE_12", "AGE_14", "AGE_16", "AGE_18"], platforms: [], rating: true, runtime: true,
  orders: ["POPULARITY", "RATING", "RELEASE", "TITLE"], direction: true,
};
const sources: DiscoverSource[] = [
  { type: "MOVIE", status: "OK", message: null, capabilities: tmdb },
  { type: "SERIES", status: "OK", message: null, capabilities: { ...tmdb, ageRatings: [] } },
  { type: "ANIME", status: "OK", message: null, capabilities: { ...tmdb, ageRatings: [] } },
  { type: "GAME", status: "UNAVAILABLE", message: "Jogos indisponíveis no momento.", capabilities: null },
  { type: "BOOK", status: "OK", message: null, capabilities: {
    genres: genres(["FANTASY", "SCIENCE_FICTION", "ROMANCE", "MYSTERY", "HORROR", "HISTORY", "POETRY"]),
    singleGenre: true, genreRequired: true, decades: false, ageRatings: [], platforms: [], rating: false, runtime: false,
    orders: ["RELEVANCE", "RELEASE"], direction: false,
  } },
];

const entry = (id: number) => visualLibrary.find((found) => found.id === id) ?? null;
const item = (type: SearchItem["type"], id: string, title: string, releaseYear: number, externalRating: number | null, entryId?: number): SearchItem => ({
  ref: { provider: "tmdb", externalId: `${type === "MOVIE" ? "movie" : "tv"}:${id}` }, type, title, originalTitle: null, releaseYear,
  images: { cover: `${COVER_ORIGIN}/covers/${id}.svg` }, authors: [], sourceUrl: null, externalRating,
  entry: entryId ? entry(entryId) : null,
});

export const DISCOVERED: SearchItem[] = [
  item("MOVIE", "duna-1", "Duna", 2021, 7.8),
  item("MOVIE", "duna-messias", "Duna: Messias", 2026, null),
  item("MOVIE", "frieren-filme", "Frieren: o filme", 2027, null),
  item("MOVIE", "avatar-3", "Avatar: Fogo e Cinzas", 2026, null),
  item("SERIES", "stranger-5", "Stranger Things — Temporada 5", 2026, 8.6),
  item("SERIES", "witcher-4", "The Witcher — Temporada 4", 2026, 6.1),
  item("MOVIE", "zootopia-2", "Zootopia 2", 2026, 7.4),
  item("SERIES", "ruptura", "Ruptura", 2022, 8.4, 3),
  item("SERIES", "the-bear", "O Urso", 2022, 8.1, 12),
  item("SERIES", "shogun", "Xógum: A Gloriosa Saga do Japão", 2024, 8.6, 10),
  item("MOVIE", "duna-2", "Duna: Parte Dois", 2024, 8.2, 7),
  item("MOVIE", "ainda-estou-aqui", "Ainda Estou Aqui", 2024, 8, 1),
];

/** The prototype's Descobrir filters in Buscar's URL, with its term still in the field. */
export const DISCOVER_ROUTE = "/entertainment/search?q=frieren&discover=1&genre=FANTASY&decade=DECADE_2020&rating=6-10&runtime=0-180";

/**
 * Answers Descobrir: what each source discovers by, games without a key, and a page of results. `empty` finds
 * nothing, `fail` answers the source's 503 and `slow` never answers, for the loading state.
 */
export async function routeEntertainmentDiscover(page: Page, mode: "ok" | "empty" | "fail" | "slow" = "ok") {
  await page.route("**/visual-api/entertainment/discover/sources", (route) => route.fulfill({ json: sources }));
  await page.route("**/visual-api/entertainment/discover?*", (route) => {
    if (mode === "slow") return undefined;
    if (mode === "fail") {
      return route.fulfill({ status: 503, json: { code: "TEMPORARILY_UNAVAILABLE", message: "Filmes indisponíveis no momento. Tente de novo." } });
    }
    const params = new URL(route.request().url()).searchParams;
    return route.fulfill({
      json: { type: params.get("type"), page: Number(params.get("page")), hasMore: false, items: mode === "empty" ? [] : DISCOVERED },
    });
  });
}
