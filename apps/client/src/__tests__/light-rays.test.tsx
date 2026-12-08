import { createRef } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { LightRays } from '@/components/ui/light-rays';
import { AppLayout } from '@/components/layout/AppLayout';

vi.mock('@/components/layout/AppTopBar', () => ({ AppTopBar: () => <div data-testid="top-bar" /> }));
vi.mock('@/components/layout/AppContextRail', () => ({ AppContextRail: () => <div data-testid="context-rail" /> }));
vi.mock('@/components/layout/AppSidebar', () => ({ AppSidebar: () => <div data-testid="sidebar" /> }));
vi.mock('@/components/tasks/TaskEditor', () => ({ TaskEditor: () => null }));
vi.mock('@/components/projects/CreateProjectDialog', () => ({ CreateProjectDialog: () => null }));
vi.mock('@/components/goals/GoalEditor', () => ({ GoalEditorDialog: () => null }));

function mockReducedMotion(reduced: boolean) {
  const original = window.matchMedia;
  return vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
    ...original(query),
    matches: query.includes('prefers-reduced-motion') ? reduced : original(query).matches,
  }));
}

describe('LightRays', () => {
  it('renderiza camada decorativa com aria-hidden, pointer-events-none e token CSS padrão sem ciclo', () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(<LightRays ref={ref} />);
    const root = container.querySelector<HTMLElement>('[data-light-rays]');

    expect(root).not.toBeNull();
    expect(ref.current).toBe(root);
    expect(root).toHaveAttribute('aria-hidden', 'true');
    expect(root).toHaveClass('pointer-events-none', 'isolate');
    expect(root?.style.contain).toBe('strict');
    expect(root?.style.getPropertyValue('--light-rays-tint')).toBe('var(--light-rays-color)');
    expect(root?.style.getPropertyValue('--light-rays-color')).toBe('');
    expect(root?.style.getPropertyValue('--light-rays-blur')).toBe('36px');
    expect(root?.style.getPropertyValue('--light-rays-length')).toBe('70vh');
    expect(container.querySelectorAll('[data-light-ray]')).toHaveLength(7);
  });

  it('gera geometria 100% determinística entre montagens sem aleatoriedade', () => {
    const media = mockReducedMotion(true);
    try {
      const first = render(<LightRays count={5} />);
      const firstStyles = Array.from(first.container.querySelectorAll<HTMLElement>('[data-light-ray]')).map(
        (node) => node.getAttribute('style'),
      );
      first.unmount();

      const second = render(<LightRays count={5} />);
      const secondStyles = Array.from(second.container.querySelectorAll<HTMLElement>('[data-light-ray]')).map(
        (node) => node.getAttribute('style'),
      );

      expect(firstStyles).toHaveLength(5);
      expect(secondStyles).toEqual(firstStyles);
    } finally {
      media.mockRestore();
    }
  });

  it.each([
    [true, 'static'],
    [false, 'animated'],
  ] as const)('respeita prefers-reduced-motion=%s renderizando raios em modo %s', (reduced, expectedMode) => {
    const media = mockReducedMotion(reduced);
    try {
      const { container } = render(<LightRays count={4} />);
      const rays = Array.from(container.querySelectorAll<HTMLElement>('[data-light-ray]'));

      expect(rays).toHaveLength(4);
      for (const ray of rays) {
        expect(ray).toHaveAttribute('data-light-ray', expectedMode);
        if (reduced) {
          expect(Number(ray.style.opacity)).toBeGreaterThan(0);
          expect(ray.style.transform).toMatch(/^rotate\(-?\d+(\.\d+)?deg\)$/);
        }
      }
    } finally {
      media.mockRestore();
    }
  });

  it('aceita count=0 e personalização de cor, blur e comprimento', () => {
    const { container } = render(
      <LightRays count={0} color="hsl(var(--primary) / 0.15)" blur={24} length="50vh" className="z-0" />,
    );
    const root = container.querySelector<HTMLElement>('[data-light-rays]');

    expect(root).toHaveClass('z-0');
    expect(root?.style.getPropertyValue('--light-rays-tint')).toBe('hsl(var(--primary) / 0.15)');
    expect(root?.style.getPropertyValue('--light-rays-blur')).toBe('24px');
    expect(root?.style.getPropertyValue('--light-rays-length')).toBe('50vh');
    expect(container.querySelectorAll('[data-light-ray]')).toHaveLength(0);
  });

  it('monta LightRays no fundo de main em AppLayout mantendo AppHeader e conteúdo acima', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/home']}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/home" element={<h1>Conteúdo principal</h1>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const main = screen.getByRole('main');
    const rays = main.querySelector('[data-light-rays]');
    const header = within(main).getByRole('banner');
    const pageContent = main.querySelector('[data-page-content]');

    expect(main).toHaveClass('relative');
    expect(rays).not.toBeNull();
    expect(rays).toHaveAttribute('aria-hidden', 'true');
    expect(rays).toHaveClass('z-0');
    expect(header).toHaveClass('relative', 'z-10');
    expect(pageContent).toHaveClass('relative', 'z-10');
    expect(within(main).getByRole('heading', { level: 1, name: 'Conteúdo principal' })).toBeVisible();
  });
});
