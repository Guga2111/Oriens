import type { Page } from "@playwright/test";
import type { SearchGroup, SearchItem } from "../../src/types/entertainment";
import { COVER_ORIGIN, visualLibrary } from "./entertainment-fixtures";

/**
 * Buscar of the prototype (docs/plans/prototypes/lazer.html, 8 Dec 2026) for “frieren”: the film from the catalog,
 * both anime seasons already in the library, and two books, the second without a cover. Books carry no score: the
 * Google Books adapter stores none.
 */
const entry = (id: number) => visualLibrary.find((found) => found.id === id) ?? null;

function result(type: SearchItem["type"], externalId: string, title: string, rest: Partial<SearchItem> = {}): SearchItem {
  return {
    ref: { provider: type === "BOOK" ? "google-books" : "tmdb", externalId }, type, title, originalTitle: null, releaseYear: null,
    images: {}, authors: [], sourceUrl: null, externalRating: null, entry: null, ...rest,
  };
}

const groups: SearchGroup[] = [
  { type: "MOVIE", status: "OK", message: null, items: [
    result("MOVIE", "movie:1", "Frieren: o filme", { releaseYear: 2027, images: { cover: `${COVER_ORIGIN}/covers/frieren-filme.svg` } }),
  ] },
  { type: "SERIES", status: "OK", message: null, items: [] },
  { type: "ANIME", status: "OK", message: null, items: [
    result("ANIME", "tv:209867:1:28", "Frieren e a Jornada para o Além — 2ª temporada", {
      releaseYear: 2026, externalRating: 9.1, images: { cover: `${COVER_ORIGIN}/covers/frieren-2.svg` }, entry: entry(2),
    }),
    result("ANIME", "tv:209867:1:0", "Frieren e a Jornada para o Além — 1ª temporada", {
      releaseYear: 2023, externalRating: 9, images: { cover: `${COVER_ORIGIN}/covers/frieren-1.svg` }, entry: entry(14),
    }),
  ] },
  { type: "GAME", status: "OK", message: null, items: [] },
  { type: "BOOK", status: "OK", message: null, items: [
    result("BOOK", "vol1", "Frieren e a Jornada para o Além, vol. 1", {
      releaseYear: 2022, authors: ["Kanehito Yamada"], images: { cover: `${COVER_ORIGIN}/covers/frieren-livro.svg` },
      sourceUrl: "https://books.google.com/books?id=vol1",
    }),
    result("BOOK", "vol2", "Frieren e a Jornada para o Além, vol. 2", {
      releaseYear: 2022, authors: ["Kanehito Yamada"], sourceUrl: "https://books.google.com/books?id=vol2",
    }),
  ] },
];

/**
 * Answers the unified search: `partial` turns the games group into the IGDB failure, `empty` finds nothing, `fail`
 * answers 503 and `slow` never answers, for the loading state.
 */
export async function routeEntertainmentSearch(page: Page, mode: "ok" | "partial" | "empty" | "fail" | "slow" = "ok") {
  await page.route("**/visual-api/entertainment/search?*", (route) => {
    if (mode === "slow") return undefined;
    if (mode === "fail") return route.fulfill({ status: 503, json: { code: "TEMPORARILY_UNAVAILABLE" } });
    const answer = groups.map((group) => {
      if (mode === "empty") return { ...group, items: [] };
      if (mode === "partial" && group.type === "GAME") return { ...group, status: "FAILED", message: "Jogos indisponíveis no momento." };
      return group;
    });
    return route.fulfill({ json: { groups: answer } });
  });
}
