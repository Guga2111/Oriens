import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppContextRail } from '@/components/layout/AppContextRail';
import { getAppContext } from '@/components/layout/app-contexts';
import { HEALTH_TABS } from '@/lib/health';
import { renderWork } from './work-fixtures';

vi.mock('@/lib/features', () => ({ HEALTH_ENABLED: true }));

describe('contexto Saúde ligado', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('entra na barra entre Lazer e Configurações, com o haltere preenchido', () => {
    renderWork(<AppContextRail />, '/health');
    const rail = screen.getByRole('navigation', { name: 'Contextos' });
    expect(within(rail).getAllByRole('link').map(link => link.textContent)).toEqual(['Trabalho', 'Finanças', 'Métricas', 'Lazer', 'Saúde', '']);
    expect(within(rail).getByRole('link', { current: 'page' })).toHaveAccessibleName('Saúde');
  });

  it('mostra no menu só as abas que existem', () => {
    const health = getAppContext('/health/qualquer');
    expect(health.id).toBe('health');
    expect(health.items.map(({ label, url }) => [label, url])).toEqual([['Resumo', '/health'], ['Treinos', '/health/workouts'], ['Dieta', '/health/nutrition']]);
    expect(health.items).toHaveLength(Object.values(HEALTH_TABS).filter(Boolean).length);
    expect(getAppContext('/healthy').id).toBe('work');
  });

  it('só liga com o valor exato da variável', async () => {
    const load = async (value: string) => {
      vi.stubEnv('VITE_HEALTH_ENABLED', value);
      vi.resetModules();
      return (await vi.importActual<typeof import('@/lib/features')>('@/lib/features')).HEALTH_ENABLED;
    };
    expect([await load('true'), await load('false'), await load('')]).toEqual([true, false, false]);
  });
});
