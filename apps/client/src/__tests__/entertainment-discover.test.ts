import { describe, expect, it } from 'vitest';
import {
  NO_DISCOVER_FILTERS, activeDiscoverCount, discoverApiParams, discoverFromParams, discoverToParams, fitDiscover,
} from '@/lib/entertainment-discover';
import type { DiscoverCapabilities } from '@/types/entertainment';

const books: DiscoverCapabilities = {
  genres: [{ id: 'FANTASY', label: 'Fantasia' }, { id: 'HISTORY', label: 'História' }], singleGenre: true, genreRequired: true,
  decades: false, ageRatings: [], platforms: [], rating: false, runtime: false, orders: ['RELEVANCE', 'RELEASE'], direction: false,
};

describe('Descobrir na URL', () => {
  it('descarta valores fora da lista, faixas inválidas e o que a fonte não aceita', () => {
    const { open, filters } = discoverFromParams(new URLSearchParams(
      'discover=1&dtype=TOY&dtype=BOOK&genre=HISTORY&genre=FANTASY&genre=a%26b&decade=1985&age=AGE_99&rating=11-3&runtime=5-90&order=TITLE&dir=asc',
    ));
    expect(open).toBe(true);
    expect(filters).toMatchObject({ type: 'BOOK', decade: null, ageRatings: [], rating: [0, 10], runtime: [0, 240], order: 'TITLE' });
    expect(filters.genres).toEqual(['HISTORY', 'FANTASY']);

    const fitted = fitDiscover(filters, books);
    expect(fitted).toEqual({ ...NO_DISCOVER_FILTERS, type: 'BOOK', genres: ['HISTORY'] });
    expect(discoverApiParams(fitted).toString()).toBe('type=BOOK&genre=HISTORY');
    expect(activeDiscoverCount(fitted)).toBe(1);
  });

  it('grava só o que difere do padrão e mantém o termo da busca', () => {
    const next = discoverToParams(new URLSearchParams('q=duna&type=MOVIE&genre=OLD'),
      { ...NO_DISCOVER_FILTERS, rating: [6.5, 10], decade: 'EARLIER' }, true);
    expect(next.toString()).toBe('q=duna&type=MOVIE&discover=1&decade=EARLIER&rating=6.5-10');
    expect(discoverApiParams(discoverFromParams(next).filters).toString()).toBe('type=MOVIE&decade=EARLIER&ratingMin=6.5');
  });
});
