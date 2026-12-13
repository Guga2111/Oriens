import { describe, expect, it } from 'vitest';
import {
  adjacentMonth, relativeReleaseDay, releaseDescription, releaseState, releaseWeeks, releaseWeekday,
} from '@/lib/entertainment-releases';
import type { ReleaseInfo } from '@/types/entertainment';

describe('Lançamentos', () => {
  const today = '2026-03-20';

  it('restaura mês, origem, formato e tipo da URL, com o mês atual como padrão', () => {
    expect(releaseState(new URLSearchParams('mes=2026-04&origem=minha-lista&formato=agenda&tipo=BOOK'), today))
      .toEqual({ month: '2026-04', source: 'MY_LIST', view: 'agenda', type: 'BOOK' });
    expect(releaseState(new URLSearchParams('mes=0000-02&tipo=BOOK'), today))
      .toEqual({ month: '2026-03', source: 'POPULAR', view: 'calendar', type: null });
  });

  it('começa na segunda, inclui 29 de fevereiro e navega entre anos', () => {
    const feb = releaseWeeks('2028-02');
    expect(feb[0]).toEqual([null, '2028-02-01', '2028-02-02', '2028-02-03', '2028-02-04', '2028-02-05', '2028-02-06']);
    expect(feb.at(-1)).toEqual(['2028-02-28', '2028-02-29', null, null, null, null, null]);
    expect(adjacentMonth('2026-12', 1)).toBe('2027-01');
    expect(adjacentMonth('0001-01', -1)).toBeNull();
    expect(adjacentMonth('9999-12', 1)).toBeNull();
  });

  it('apresenta a data do próximo episódio em relação ao hoje do produto', () => {
    const episode: ReleaseInfo = {
      type: 'SERIES', title: 'Série em exibição', date: '2026-03-27', season: 2, episode: 9, ref: null, images: {},
    };
    expect(releaseDescription(episode)).toBe('Episódio 9');
    expect(relativeReleaseDay(episode.date, today)).toBe('Em 7 dias');
    expect(relativeReleaseDay('2026-03-19', today)).toBe('Ontem');
    expect(releaseWeekday(episode.date)).toBe('sex');
  });
});
