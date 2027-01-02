import { useState } from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import mermaid from 'mermaid';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EditableAvatar } from '@/components/common/EditableAvatar';
import { InlineText } from '@/components/common/InlineText';
import { EditEntryDialog } from '@/components/financial/EditEntryDialog';
import { HealthTour } from '@/components/health/HealthTour';
import { CreateProjectDialog } from '@/components/projects/CreateProjectDialog';
import { ActivityCalendar } from '@/components/statistics/ActivityCalendar';
import MermaidPreview from '@/components/tasks/description/MermaidPreview';
import { useIsMobile } from '@/hooks/use-mobile';
import { useHealthTour } from '@/hooks/useHealthTour';
import { useLatest } from '@/hooks/useLatest';
import { StatisticsPage } from '@/pages/StatisticsPage';
import api from '@/services/api';
import type { EntryDTO } from '@/types/financial';
import type { ActivityData, HabitsData } from '@/types/statistics';
import type { WorkProject } from '@/types/work';
import type { UseQueryResult } from '@tanstack/react-query';
import { project, renderWork } from './work-fixtures';

const clock = vi.hoisted(() => ({ today: '2026-12-06' }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/hooks/useProductToday', () => ({ useProductToday: () => clock.today }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), put: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), render: vi.fn() } }));

beforeEach(() => {
  clock.today = '2026-12-06';
  vi.mocked(api.get).mockReturnValue(new Promise(() => {}));
});

/** Renders `view(value)` and returns the button that asks for another render of the parent, and the one that changes the value. */
function Parent<T>({ values, view }: { values: T[]; view: (value: T) => React.ReactNode }) {
  const [at, setAt] = useState(0);
  const [, again] = useState(0);
  return <>{view(values[at])}<button onClick={() => setAt(at + 1)}>próximo</button><button onClick={() => again(n => n + 1)}>de novo</button></>;
}
// The dialogs make the rest of the page inert, so the buttons are reached without a pointer.
const press = (name: string) => act(() => { screen.getByText(name).click(); });

describe('rascunhos', () => {
  const entry = (id: number, description: string): EntryDTO => ({ id, version: 0, amount: 10, entryDate: '2026-11-13', tagId: 1, description });

  it('o lançamento mantém o digitado quando a tela atualiza, e recomeça ao trocar ou reabrir', async () => {
    const first = entry(1, 'Mercado'), second = entry(2, 'Farmácia');
    renderWork(<Parent values={[first, second, null, second]} view={value =>
      <EditEntryDialog open={value !== null} entry={value} tags={[]} onOpenChange={vi.fn()} onSuccess={vi.fn()} />} />);
    const field = () => screen.getByLabelText(/Descrição/);
    expect(field()).toHaveValue('Mercado');
    await userEvent.type(field(), ' do mês');
    press('de novo');
    expect(field()).toHaveValue('Mercado do mês');
    press('próximo');
    expect(field()).toHaveValue('Farmácia');
    await userEvent.type(field(), ' 24h');
    press('próximo');
    press('próximo');
    expect(field()).toHaveValue('Farmácia');
  });

  it('o projeto mantém o digitado quando chega uma versão nova, e recomeça ao trocar ou reabrir', async () => {
    const newer: WorkProject = { ...project, title: 'Nome do servidor', version: 5 };
    const other: WorkProject = { ...project, id: 10, title: 'Outro projeto' };
    renderWork(<Parent values={[project, newer, other, null, other]} view={value =>
      <CreateProjectDialog open={value !== null} projectToEdit={value} onOpenChange={vi.fn()} onSuccess={vi.fn()} />} />);
    const field = () => screen.getByLabelText('Título do Projeto');
    await userEvent.type(field(), ' 2027');
    press('próximo');
    expect(field()).toHaveValue('Site pessoal 2027');
    press('próximo');
    expect(field()).toHaveValue('Outro projeto');
    await userEvent.type(field(), ' mudado');
    press('próximo');
    press('próximo');
    expect(field()).toHaveValue('Outro projeto');
  });

  it('o texto editado no lugar só aceita o valor do servidor quando não está em edição', async () => {
    render(<Parent values={['Um', 'Dois', 'Três']} view={value => <InlineText value={value} label="Título" maxLength={50} onCommit={async () => true} />} />);
    const field = screen.getByLabelText('Título');
    press('próximo');
    expect(field).toHaveValue('Dois');
    await userEvent.type(field, '!');
    press('próximo');
    expect(field).toHaveValue('Dois!');
    expect(field).toHaveFocus();
  });
});

it('a foto salva toma o lugar da prévia', async () => {
  const original = window.Image;
  // Radix shows the photo only after loading it, which jsdom does not do.
  window.Image = class extends EventTarget { set src(_: string) { setTimeout(() => this.dispatchEvent(new Event('load'))); } } as unknown as typeof Image;
  try {
    const { container } = render(<Parent values={['/a.png', '/b.png']} view={src => <EditableAvatar src={src} fallback="P" alt="Foto" />} />);
    press('próximo');
    await waitFor(() => expect(container.querySelector('img')).toHaveAttribute('src', '/b.png'));
  } finally { window.Image = original; }
});

it('no celular, já o primeiro render é o do celular', () => {
  const width = window.innerWidth;
  window.innerWidth = 390;
  const seen: boolean[] = [];
  function Probe() { seen.push(useIsMobile()); return null; }
  render(<Probe />);
  window.innerWidth = width;
  expect(seen[0]).toBe(true);
});

it('useLatest entrega o valor do último render na mesma referência', () => {
  const { result, rerender } = renderHook(({ value }) => useLatest(value), { initialProps: { value: 1 } });
  const first = result.current;
  rerender({ value: 2 });
  expect(result.current).toBe(first);
  expect(first.current).toBe(2);
});

it('fechar o tour em outra aba volta ao Resumo e devolve o foco ao botão de ajuda', async () => {
  const user = userEvent.setup();
  function Summary() { const { start, helpRef } = useHealthTour(); return <button ref={helpRef} onClick={start}>Ajuda</button>; }
  renderWork(<HealthTour><Routes><Route path="/health" element={<Summary />} /><Route path="*" element={<p>Outra aba</p>} /></Routes></HealthTour>, '/health');
  await user.click(screen.getByRole('button', { name: 'Ajuda' }));
  await user.keyboard('{ArrowRight}');
  expect(screen.getByText('Outra aba')).toBeInTheDocument();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Ajuda' })).toHaveFocus());
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('ao mudar a janela, o calendário de atividade volta a focar o último dia', () => {
  const query = <T,>(data: T) => ({ data, isPending: false, isError: false, refetch: vi.fn() }) as unknown as UseQueryResult<T, Error>;
  const tasks = query({ coverageFrom: '2026-10-01', days: [] } as unknown as ActivityData), habits = query({ coverageFrom: '2026-10-01', days: [] } as unknown as HabitsData);
  renderWork(<Parent values={['2026-11-15', '2026-11-20']} view={endDate =>
    <ActivityCalendar period={{ startDate: '2026-11-01', endDate }} today="2026-11-20" tasks={tasks} habits={habits} onSelect={vi.fn()} onWindowChange={vi.fn()} />} />);
  const stop = () => document.querySelector('button[role="gridcell"][tabindex="0"]')!;
  fireEvent.keyDown(stop(), { key: 'ArrowLeft' });
  expect(stop()).toHaveAttribute('data-date', '2026-11-08');
  press('próximo');
  expect(stop()).toHaveAttribute('data-date', '2026-11-20');
});

describe('Estatísticas na virada do dia', () => {
  const interval = () => screen.getByRole('button', { name: /^Escolher intervalo/ }).getAttribute('aria-label');

  it('o período pronto e a janela anual acompanham o dia', () => {
    renderWork(<Parent values={[0]} view={() => <StatisticsPage />} />);
    expect(interval()).toContain('07/11 – 06/12');
    clock.today = '2026-12-07';
    press('de novo');
    expect(interval()).toContain('08/11 – 07/12');
    expect(screen.getByRole('button', { name: 'Avançar janela anual um mês' })).toBeDisabled();
  });

  it('a janela anual escolhida e o intervalo personalizado ficam onde estavam', async () => {
    const user = userEvent.setup();
    renderWork(<Parent values={[0]} view={() => <StatisticsPage />} />);
    await user.click(screen.getByRole('button', { name: 'Recuar janela anual um mês' }));
    await user.click(screen.getByRole('button', { name: /^Escolher intervalo/ }));
    const picker = screen.getByRole('dialog');
    await user.click(within(picker).getByRole('button', { name: /10 de novembro/ }));
    await user.click(within(picker).getByRole('button', { name: /12 de novembro/ }));
    await user.click(within(picker).getByRole('button', { name: 'Aplicar período' }));
    expect(interval()).toContain('10/11 – 12/11');
    clock.today = '2026-12-07';
    press('de novo');
    expect(interval()).toContain('10/11 – 12/11');
    expect(screen.getByRole('button', { name: 'Avançar janela anual um mês' })).toBeEnabled();
  });
});

describe('prévia do Mermaid', () => {
  afterEach(() => vi.useRealTimers());

  it('ao mudar o código não deixa o diagrama anterior, nem ao voltar a ele antes do novo', async () => {
    vi.useFakeTimers();
    const html = btoa('<svg xmlns="http://www.w3.org/2000/svg"><g></g></svg>');
    vi.mocked(mermaid.render).mockResolvedValue({ svg: `<iframe src="data:text/html;charset=UTF-8;base64,${html}">`, diagramType: 'flowchart' });
    URL.createObjectURL = vi.fn(() => 'blob:diagrama');
    URL.revokeObjectURL = vi.fn();
    render(<Parent values={['graph A', 'graph B', 'graph A']} view={source => <MermaidPreview source={source} />} />);
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(screen.getByRole('img')).toHaveAttribute('src', 'blob:diagrama');
    press('próximo');
    expect(screen.queryByRole('img')).toBeNull();
    press('próximo');
    expect(screen.getByText('Gerando diagrama…')).toBeVisible();
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(screen.getByRole('img')).toBeVisible();
  });
});
