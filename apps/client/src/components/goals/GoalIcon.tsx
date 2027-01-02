import { createElement } from 'react';
import type { LucideProps } from 'lucide-react';
import { resolveGoalIcon } from '@/lib/goal-icons';

/** The icon chosen for a goal, by its key. An unknown key shows the default target. */
export function GoalIcon({ icon, ...props }: Omit<LucideProps, 'ref'> & { icon?: string | null }) {
  return createElement(resolveGoalIcon(icon), props);
}
