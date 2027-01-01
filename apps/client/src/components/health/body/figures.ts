import { BODY_BACK } from '@/components/health/body/body-back';
import { BODY_FRONT } from '@/components/health/body/body-front';
import { groupOutline } from '@/components/health/body/outline';
import type { RecoveryBand } from '@/types/health';

export const FIGURES = [
  { id: 'front', label: 'Frente', name: 'Músculos de frente', viewBox: '40 70 644 1310', ...groupOutline(BODY_FRONT) },
  { id: 'back', label: 'Costas', name: 'Músculos de costas', viewBox: '764 70 644 1310', ...groupOutline(BODY_BACK) },
];
export type Figure = typeof FIGURES[number];
/** A muscle drawn on both figures is one stop of the keyboard, on the first of them. */
export const FIRST_FIGURE = new Map(FIGURES.flatMap(({ id, muscles }) => muscles.map(({ muscle }) => [muscle, id] as const)).reverse());

/** The bands from the most to the least tired, in the colours of the design; the text always says which one it is. */
export const BAND_STYLE: Record<RecoveryBand, { fill: string; solid: string; bar: string }> = {
  FATIGUED: { fill: 'fill-primary', solid: 'bg-primary', bar: '[&>*]:bg-primary' },
  RECOVERING: { fill: 'fill-now/65', solid: 'bg-now', bar: '[&>*]:bg-now' },
  READY: { fill: 'fill-positive/25', solid: 'bg-positive', bar: '[&>*]:bg-positive' },
};
