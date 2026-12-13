import { render, screen, within } from '@testing-library/react';
import { ChartDonutIcon } from '@phosphor-icons/react/dist/csr/ChartDonut';
import { Flag } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { AppContextRail } from '@/components/layout/AppContextRail';
import { getAppContext } from '@/components/layout/app-contexts';
import { renderWork } from './work-fixtures';

describe('contextos do shell', () => {
  it.each([
    ['/tasks', 'work'], ['/tasks/', 'work'], ['/tasks/project/9', 'work'],
    ['/projects', 'work'], ['/goals', 'work'], ['/habits', 'work'], ['/all-data', 'work'], ['/financial', 'financial'], ['/financial/entries', 'financial'],
    ['/financial/', 'financial'], ['/stats', 'statistics'], ['/config', 'settings'],
    ['/support', 'settings'], ['/admin/support', 'settings'], ['/admin/management', 'settings'],
    ['/admin/new-section', 'settings'], ['/financial-other', 'work'], ['/stats-other', 'work'],
    ['/administrator', 'work'], ['/entertainment', 'entertainment'], ['/entertainment/library/7', 'entertainment'],
    ['/entertainment-other', 'work'],
  ])('resolve %s para %s sem confundir prefixos parciais', (path, id) => {
    expect(getAppContext(path).id).toBe(id);
  });

  it.each([
    ['/tasks/project/9', 'Trabalho'], ['/financial', 'Financeiro'],
    ['/stats', 'Estatísticas'], ['/support', 'Configurações'], ['/admin/support', 'Configurações'],
    ['/entertainment/library', 'Lazer'],
  ])('marca somente o contexto de %s e mantém Configurações no fim', (path, label) => {
    renderWork(<AppContextRail />, path);
    const rail = screen.getByRole('navigation', { name: 'Contextos' });
    const links = within(rail).getAllByRole('link');
    expect(links.map(link => link.textContent)).toEqual(['Trabalho', 'Finanças', 'Métricas', 'Lazer', '']);
    expect(within(rail).getByRole('link', { current: 'page' })).toHaveAccessibleName(label);
    expect(links[4]).toHaveAccessibleName('Configurações');
    expect(links[4]).toHaveAttribute('href', '/config');
  });

  it('preenche os ícones Phosphor e mantém o traço do ícone lucide de Ajustes', () => {
    const filled = render(<ChartDonutIcon weight="fill" />).container.querySelector('svg')!.innerHTML;
    renderWork(<AppContextRail />, '/tasks');
    const icon = (name: string) => screen.getByRole('link', { name }).querySelector('svg')!;
    expect(icon('Estatísticas').innerHTML).toBe(filled);
    expect(icon('Configurações')).toHaveClass('lucide-settings');
    expect(icon('Configurações')).not.toHaveAttribute('weight');
  });

  it('ordena a navegação de Trabalho conforme a spec (Início, Hoje, Projetos, Metas, Hábitos, Explorar)', () => {
    const work = getAppContext('/goals');
    expect(work.items.map(item => item.label)).toEqual([
      'Início',
      'Hoje',
      'Projetos',
      'Metas',
      'Hábitos',
      'Explorar',
    ]);
    const goalsItem = work.items.find(item => item.label === 'Metas');
    expect(goalsItem?.url).toBe('/goals');
    expect(goalsItem?.icon).toBe(Flag);
  });
});
