import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorkDatePicker } from '@/components/common/WorkDatePicker';
import { Calendar } from '@/components/ui/calendar';
import { pickPeriodDay } from '@/lib/objectives';

vi.mock('@/hooks/useProductToday', () => ({ useProductToday: () => '2026-11-15' }));
afterEach(() => vi.unstubAllEnvs());

const weekdays = (grid: HTMLElement) => [...grid.querySelectorAll('th')].map(cell => cell.getAttribute('aria-label'));
const day = (name: string) => screen.getByRole('button', { name });

async function openPicker(props: Partial<Parameters<typeof WorkDatePicker>[0]> = {}) {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<WorkDatePicker label="Prazo" value="2026-11-18" onChange={onChange} {...props} />);
  const trigger = screen.getByRole('button', { name: /^Prazo:/ });
  trigger.focus();
  await user.keyboard('{Enter}');
  return { user, onChange, trigger };
}

describe('calendário compartilhado', () => {
  it('fala pt-BR sem que a tela configure nada', () => {
    render(<Calendar mode="single" selected={new Date(2026, 10, 18)} defaultMonth={new Date(2026, 10, 1)} today={new Date(2026, 10, 15)} onSelect={vi.fn()} />);
    const grid = screen.getByRole('grid', { name: 'novembro 2026' });
    expect(weekdays(grid)).toEqual(['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']);
    expect(day('Hoje, domingo, 15 de novembro de 2026')).toBeVisible();
    expect(day('quarta-feira, 18 de novembro de 2026, selecionado')).toBeVisible();
    expect(day('Mês anterior')).toBeEnabled();
    expect(day('Próximo mês')).toBeEnabled();
  });

  it('respeita a semana que começa na segunda', () => {
    render(<Calendar mode="single" weekStartsOn={1} defaultMonth={new Date(2026, 10, 1)} onSelect={vi.fn()} />);
    expect(weekdays(screen.getByRole('grid'))[0]).toBe('segunda-feira');
  });

  it('abre no dia selecionado e percorre dias, semanas e meses pelo teclado', async () => {
    const { user, onChange } = await openPicker();
    expect(day('quarta-feira, 18 de novembro de 2026, selecionado')).toHaveFocus();
    for (const [key, name] of [
      ['ArrowRight', 'quinta-feira, 19 de novembro de 2026'],
      ['ArrowDown', 'quinta-feira, 26 de novembro de 2026'],
      ['ArrowLeft', 'quarta-feira, 25 de novembro de 2026'],
      ['ArrowUp', 'quarta-feira, 18 de novembro de 2026, selecionado'],
      ['Home', 'Hoje, domingo, 15 de novembro de 2026'],
      ['End', 'sábado, 21 de novembro de 2026'],
      ['PageDown', 'segunda-feira, 21 de dezembro de 2026'],
      ['PageUp', 'sábado, 21 de novembro de 2026'],
    ]) {
      await user.keyboard(`{${key}}`);
      expect(day(name)).toHaveFocus();
    }
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('2026-11-21');
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  });

  it('Esc fecha sem escolher e devolve o foco ao campo', async () => {
    const { user, onChange, trigger } = await openPicker();
    await user.keyboard('{ArrowRight}{Escape}');
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('o teclado para no último dia permitido', async () => {
    const { user } = await openPicker({ min: '2026-11-17', max: '2026-11-19' });
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(day('quinta-feira, 19 de novembro de 2026')).toHaveFocus();
    expect(day('sexta-feira, 20 de novembro de 2026')).toBeDisabled();
    await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}');
    expect(day('terça-feira, 17 de novembro de 2026')).toHaveFocus();
  });

  it.each(['America/Recife', 'UTC', 'Pacific/Auckland'])('grava o mesmo dia que a pessoa clicou em %s', async zone => {
    vi.stubEnv('TZ', zone);
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(zone);
    const { user, onChange } = await openPicker({ value: '2026-11-01' });
    await user.click(within(screen.getByRole('grid', { name: 'novembro 2026' })).getByRole('button', { name: 'segunda-feira, 30 de novembro de 2026' }));
    expect(onChange).toHaveBeenCalledWith('2026-11-30');
  });
});

it.each([
  ['sem período, abre pelo início', '', '', '2026-11-10', '2026-11-10', ''],
  ['só com início, fecha o período', '2026-11-10', '', '2026-11-20', '2026-11-10', '2026-11-20'],
  ['só com início, um dia antes vira o início', '2026-11-10', '', '2026-11-05', '2026-11-05', '2026-11-10'],
  ['só com término, um dia antes vira o início', '', '2026-11-20', '2026-11-10', '2026-11-10', '2026-11-20'],
  ['só com término, um dia depois vira o término', '', '2026-11-20', '2026-11-25', '2026-11-20', '2026-11-25'],
  ['fechado, um dia antes amplia', '2026-11-10', '2026-11-20', '2026-11-05', '2026-11-05', '2026-11-20'],
  ['fechado, um dia no meio encurta', '2026-11-10', '2026-11-20', '2026-11-15', '2026-11-10', '2026-11-15'],
  ['fechado, o término vira um novo início', '2026-11-10', '2026-11-20', '2026-11-20', '2026-11-20', ''],
  ['fechado, o início limpa', '2026-11-10', '2026-11-20', '2026-11-10', '', ''],
])('período do objetivo: %s', (_, start, end, day, nextStart, nextEnd) => {
  expect(pickPeriodDay(day, start, end)).toEqual({ start: nextStart, end: nextEnd });
});
