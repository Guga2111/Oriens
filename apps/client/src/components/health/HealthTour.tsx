import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { GuidedTour, type TourStep } from '@/components/common/GuidedTour';
import { HealthTourContext } from '@/hooks/useHealthTour';
import { HEALTH_TABS } from '@/lib/health';
import { HEALTH_TOUR_KEY, markTourSeen } from '@/lib/tour';

const HOME = '/health';
/** One step for each tab. */
const STEPS: readonly (TourStep & { url: string })[] = [{
  id: 'summary', target: 'health-summary', url: HEALTH_TABS.summary,
  title: 'Resumo: como está o seu dia',
  description: 'Comida, água, treino e peso de hoje em uma tela. É por aqui que você começa.',
}, {
  id: 'workouts', target: 'health-workouts', url: HEALTH_TABS.workouts,
  title: 'Treinos: sua ficha pronta',
  description: 'Veja o próximo treino e comece por aqui. A carga da última vez já vem preenchida.',
}, {
  id: 'diet', target: 'health-diet', url: HEALTH_TABS.diet,
  title: 'Dieta: marque o que comeu',
  description: 'O cardápio do dia já vem montado. Toque no check de cada refeição e veja aqui quanto falta das suas metas.',
}, {
  id: 'evolution', target: 'health-evolution', url: HEALTH_TABS.evolution,
  title: 'Evolução: seu caminho até a meta',
  description: 'Compare peso, comida e treino ao longo do tempo. As metas também são editadas aqui.',
}];

/** Keeps the tour over the tabs, since each step opens one of them. It ends where it began, on the Resumo. */
export function HealthTour({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [state, setState] = useState<'closed' | 'open' | 'leaving'>('closed');
  const helpRef = useRef<HTMLButtonElement>(null);
  const tour = useMemo(() => ({ start: () => setState('open'), helpRef }), []);
  const home = pathname.replace(/\/$/, '') === HOME;
  const close = () => {
    markTourSeen(HEALTH_TOUR_KEY);
    // Always: the last step may still be on its way to its tab, and only this navigation takes its place.
    navigate(HOME, { replace: true });
    setState('leaving');
  };
  // The button that gets the focus exists only on the Resumo.
  useEffect(() => { if (state === 'leaving' && home) setState('closed'); }, [state, home]);
  return (
    <HealthTourContext.Provider value={tour}>
      {children}
      <GuidedTour open={state !== 'closed'} steps={STEPS} onClose={close} fallbackFocus={helpRef}
        onStep={step => { const url = STEPS.find(({ id }) => id === step.id)?.url; if (url && url !== pathname) navigate(url); }} />
    </HealthTourContext.Provider>
  );
}
