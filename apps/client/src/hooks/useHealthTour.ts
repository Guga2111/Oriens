import { createContext, useContext, type RefObject } from 'react';

type HealthTour = {
  /** Starts the tour that goes through the tabs of Saúde. */
  start: () => void;
  /** The help button of the Resumo, where the focus goes when the tour closes. */
  helpRef: RefObject<HTMLButtonElement>;
};

export const HealthTourContext = createContext<HealthTour | null>(null);

export function useHealthTour(): HealthTour {
  const tour = useContext(HealthTourContext);
  if (!tour) throw new Error('useHealthTour needs HealthTour');
  return tour;
}
