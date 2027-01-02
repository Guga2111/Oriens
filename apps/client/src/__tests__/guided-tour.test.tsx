import { useRef, useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { GuidedTour, type TourStep } from '@/components/common/GuidedTour';
import { isTourSeen, markTourSeen } from '@/lib/tour';

const STEPS: readonly TourStep[] = [
  { id: 'one', target: 'one', title: 'Primeiro', description: 'Começo' },
  { id: 'two', target: 'two', title: 'Segundo', description: 'Fim' },
];

function Screen({ unmountOpener = false }: { unmountOpener?: boolean }) {
  const [open, setOpen] = useState(false);
  const help = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={help}>Ajuda</button>
      {!(unmountOpener && open) && <button onClick={() => setOpen(true)}>Abrir</button>}
      <GuidedTour open={open} steps={STEPS} onClose={() => setOpen(false)} fallbackFocus={help} />
    </>
  );
}

describe('GuidedTour', () => {
  it('prende o foco, troca de passo pelas setas, fecha com Esc e devolve o foco a quem abriu', async () => {
    const user = userEvent.setup();
    render(<Screen />);
    const opener = screen.getByRole('button', { name: 'Abrir' });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Primeiro' });
    expect(dialog).toHaveFocus();
    for (let presses = 0; presses < 5; presses++) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByRole('dialog', { name: 'Segundo' })).toHaveAccessibleDescription('Fim');
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('dialog', { name: 'Primeiro' })).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('devolve o foco ao botão de ajuda quando quem abriu já saiu da tela', async () => {
    const user = userEvent.setup();
    render(<Screen unmountOpener />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    await user.click(screen.getByRole('button', { name: 'Pular' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ajuda' })).toHaveFocus());
  });

  it('reaberto, começa do primeiro passo e avisa quem acompanha os passos', async () => {
    const user = userEvent.setup();
    const onStep = vi.fn();
    const tour = (open: boolean) => <GuidedTour open={open} steps={STEPS} onClose={vi.fn()} onStep={step => onStep(step.id)} />;
    const { rerender } = render(tour(true));
    await user.keyboard('{ArrowRight}');
    rerender(tour(false));
    rerender(tour(true));
    expect(screen.getByRole('dialog', { name: 'Primeiro' })).toBeVisible();
    expect(onStep.mock.calls.flat()).toEqual(['one', 'two', 'one']);
  });

  it('guarda que a pessoa já viu, uma chave por tela', () => {
    expect(isTourSeen('a')).toBe(false);
    markTourSeen('a');
    expect([isTourSeen('a'), isTourSeen('b')]).toEqual([true, false]);
  });
});
