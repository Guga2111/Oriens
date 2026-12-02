import type { Schema } from '@/api/schema';
export const TASK_LABEL_COLORS = ['RED', 'ORANGE', 'YELLOW', 'GREEN', 'BLUE', 'GRAY'] as const;
export type TaskLabelColor = typeof TASK_LABEL_COLORS[number];
export type TaskLabel = Schema<'LabelView'>;
export type TaskLabelInput = Schema<'LabelInput'>;
