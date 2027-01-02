import type { MuscleGroup } from '@/types/health';

export type BodyPart = { slug?: string; path?: { common?: string[]; left?: string[]; right?: string[] } };

const MUSCLE_OF: Record<string, MuscleGroup> = {
  chest: 'CHEST', deltoids: 'SHOULDERS', biceps: 'BICEPS', triceps: 'TRICEPS', abs: 'CORE', obliques: 'CORE',
  trapezius: 'BACK', 'upper-back': 'BACK', 'lower-back': 'BACK', gluteal: 'GLUTES', quadriceps: 'QUADS', adductors: 'QUADS',
  hamstring: 'HAMSTRINGS', calves: 'CALVES', tibialis: 'CALVES',
};

/** The outlines of a figure by muscle group, and those that are no group of Oriens (head, hands, joints). */
export function groupOutline(parts: BodyPart[]): { neutral: string[]; muscles: { muscle: MuscleGroup; paths: string[] }[] } {
  const neutral: string[] = [];
  const muscles = new Map<MuscleGroup, string[]>();
  for (const { slug = '', path } of parts) {
    const paths = [...(path?.common ?? []), ...(path?.left ?? []), ...(path?.right ?? [])];
    const muscle = MUSCLE_OF[slug];
    if (!muscle) neutral.push(...paths);
    else muscles.set(muscle, [...(muscles.get(muscle) ?? []), ...paths]);
  }
  return { neutral, muscles: [...muscles].map(([muscle, paths]) => ({ muscle, paths })) };
}
