import { BODY_BACK } from '@/components/health/body/body-back';
import { BODY_FRONT } from '@/components/health/body/body-front';
import { groupOutline } from '@/components/health/body/outline';

export const FIGURES = [
  { id: 'front', label: 'Frente', name: 'Músculos de frente', viewBox: '40 70 644 1310', ...groupOutline(BODY_FRONT) },
  { id: 'back', label: 'Costas', name: 'Músculos de costas', viewBox: '764 70 644 1310', ...groupOutline(BODY_BACK) },
];
export type Figure = typeof FIGURES[number];
/** A muscle drawn on both figures is one stop of the keyboard, on the first of them. */
export const FIRST_FIGURE = new Map(FIGURES.flatMap(({ id, muscles }) => muscles.map(({ muscle }) => [muscle, id] as const)).reverse());
