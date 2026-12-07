import { differenceInCalendarDays, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Award,
  BookOpen,
  Briefcase,
  Cloud,
  Code2,
  Database,
  Dumbbell,
  Globe,
  Heart,
  Rocket,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { parseLocalDate } from '@/lib/date';
import { OBJECTIVE_STATUSES, objectiveStatusLabel, type ObjectiveStatus } from '@/lib/objectives';
import { validCalendarDate } from '@/lib/work-form';
import type { GoalIconKey, GoalViewMode } from '@/types/goals';

export interface GoalIconEntry {
  key: GoalIconKey;
  label: string;
  icon: LucideIcon;
}

/** Closed catalog of 12 lucide-react icons for Goals (D16). Fallback is `target`. */
export const GOAL_ICONS: readonly GoalIconEntry[] = [
  { key: 'target', label: 'Alvo', icon: Target },
  { key: 'code', label: 'Código', icon: Code2 },
  { key: 'cloud', label: 'Nuvem', icon: Cloud },
  { key: 'database', label: 'Banco de dados', icon: Database },
  { key: 'briefcase', label: 'Carreira', icon: Briefcase },
  { key: 'book', label: 'Estudos', icon: BookOpen },
  { key: 'heart', label: 'Saúde', icon: Heart },
  { key: 'dumbbell', label: 'Treino', icon: Dumbbell },
  { key: 'wallet', label: 'Finanças', icon: Wallet },
  { key: 'globe', label: 'Idiomas e viagens', icon: Globe },
  { key: 'rocket', label: 'Lançamento', icon: Rocket },
  { key: 'award', label: 'Conquista', icon: Award },
];

const ICON_MAP = new Map<string, GoalIconEntry>(GOAL_ICONS.map(entry => [entry.key, entry]));

export function normalizeGoalIconKey(key?: string | null): GoalIconKey {
  if (!key) return 'target';
  const entry = ICON_MAP.get(key.trim().toLowerCase());
  return entry ? entry.key : 'target';
}

export function resolveGoalIcon(key?: string | null): LucideIcon {
  return ICON_MAP.get(normalizeGoalIconKey(key))?.icon ?? Target;
}

export function goalIconLabel(key?: string | null): string {
  return ICON_MAP.get(normalizeGoalIconKey(key))?.label ?? 'Alvo';
}

export const GOAL_STATUSES = OBJECTIVE_STATUSES;
export const goalStatusLabel = objectiveStatusLabel;

export function isActiveGoalStatus(status: ObjectiveStatus): boolean {
  return status !== 'CONCLUDED' && status !== 'CANCELLED';
}

export const COMPACT_CHIP_CLASS =
  'h-6 flex-none gap-1 bg-transparent px-2 text-xs [&_svg]:!size-3';

export const OVERDUE_BADGE_CLASS =
  'h-6 flex-none gap-1 bg-transparent px-2 text-xs border-negative/50 text-negative [&_svg]:!size-3 [&_svg]:!text-negative';

export function goalStatusDotClass(status: ObjectiveStatus, overdue = false): string {
  if (overdue && isActiveGoalStatus(status)) return 'bg-negative';
  switch (status) {
    case 'CONCLUDED':
      return 'bg-state-completed';
    case 'ON_DOING':
      return 'bg-state-started';
    case 'PAUSED':
      return 'bg-muted-foreground';
    default:
      return 'bg-muted-foreground';
  }
}

export function goalProgressPercent(completed: number, nonCancelled: number): number | null {
  if (nonCancelled <= 0) return null;
  return Math.round((Math.min(completed, nonCancelled) / nonCancelled) * 100);
}

export function formatGoalProgress(
  completed: number,
  nonCancelled: number,
  unit: 'marcos' | 'tarefas',
): string {
  if (nonCancelled <= 0) return `0/0 ${unit}`;
  const safeCompleted = Math.min(completed, nonCancelled);
  return `${safeCompleted}/${nonCancelled} ${unit}`;
}

export function formatGoalPeriod(startDate?: string | null, dueDate?: string | null, compact = false): string {
  const fmt = (value: string) => {
    const parsed = parseLocalDate(value);
    if (!parsed) return value;
    return format(parsed, compact ? 'dd/MM/yy' : 'dd MMM yyyy', { locale: ptBR });
  };
  if (startDate && dueDate) {
    if (compact && startDate.slice(0, 4) === dueDate.slice(0, 4)) {
      const startParsed = parseLocalDate(startDate);
      if (startParsed) return `${format(startParsed, 'dd/MM')} – ${fmt(dueDate)}`;
    }
    return `${fmt(startDate)} – ${fmt(dueDate)}`;
  }
  if (startDate) return `${compact ? 'Desde' : 'A partir de'} ${fmt(startDate)}`;
  if (dueDate) return `Até ${fmt(dueDate)}`;
  return 'Sem período';
}

export interface GoalDeadlineInfo {
  label: string;
  overdue: boolean;
}

export function formatGoalDeadline(
  dueDate: string | null | undefined,
  status: ObjectiveStatus,
  today: string,
): GoalDeadlineInfo | null {
  if (!dueDate || !isActiveGoalStatus(status)) return null;
  const due = parseLocalDate(dueDate);
  const now = parseLocalDate(today);
  if (!due || !now) return null;
  const diff = differenceInCalendarDays(due, now);
  if (diff < 0) {
    const days = Math.abs(diff);
    return { label: `Atrasado há ${days} ${days === 1 ? 'dia' : 'dias'}`, overdue: true };
  }
  if (diff === 0) {
    return { label: 'Vence hoje', overdue: false };
  }
  return { label: `Faltam ${diff} ${diff === 1 ? 'dia' : 'dias'}`, overdue: false };
}

export function formatGoalTimeRemaining(
  dueDate: string | null | undefined,
  status: ObjectiveStatus,
  today: string,
): GoalDeadlineInfo {
  if (status === 'CONCLUDED') return { label: 'Concluída', overdue: false };
  if (status === 'CANCELLED') return { label: 'Cancelada', overdue: false };
  if (!dueDate) return { label: 'Sem prazo', overdue: false };
  const due = parseLocalDate(dueDate);
  const now = parseLocalDate(today);
  if (!due || !now) return { label: 'Sem prazo', overdue: false };
  const days = differenceInCalendarDays(due, now);
  if (days < 0) {
    const abs = Math.abs(days);
    return {
      label: abs === 1 ? 'Venceu há 1 dia' : `Venceu há ${abs} dias`,
      overdue: true,
    };
  }
  if (days === 0) return { label: 'Vence hoje', overdue: false };
  if (days < 45) {
    return {
      label: days === 1 ? 'Falta 1 dia' : `Faltam ${days} dias`,
      overdue: false,
    };
  }
  const months = Math.round(days / 30);
  return {
    label: months === 1 ? 'Falta 1 mês' : `Faltam ${months} meses`,
    overdue: false,
  };
}

export function isMilestoneOutOfGoalRange(
  milestoneStart: string | null | undefined,
  milestoneDue: string | null | undefined,
  goalStart: string | null | undefined,
  goalDue: string | null | undefined,
): boolean {
  if (goalStart) {
    if (milestoneStart && milestoneStart < goalStart) return true;
    if (milestoneDue && milestoneDue < goalStart) return true;
  }
  if (goalDue) {
    if (milestoneStart && milestoneStart > goalDue) return true;
    if (milestoneDue && milestoneDue > goalDue) return true;
  }
  return false;
}

export function goalViewFromParam(raw: string | null): GoalViewMode {
  if (raw === 'checklist' || raw === 'roadmap' || raw === 'summary') return raw;
  return 'summary';
}

export function validateGoalDates(startDate: string, dueDate: string): string {
  if ((startDate && !validCalendarDate(startDate)) || (dueDate && !validCalendarDate(dueDate))) {
    return 'Informe datas válidas.';
  }
  if (startDate && dueDate && startDate > dueDate) {
    return 'O término deve ser igual ou posterior ao início.';
  }
  return '';
}

export function validateGoalFields(params: {
  title: string;
  category?: string;
  startDate: string;
  dueDate: string;
  entityLabel: 'meta' | 'marco';
}): { titleError: string; categoryError: string; dateError: string } {
  const trimmedTitle = params.title.trim();
  const titleError = !trimmedTitle
    ? `Informe o título ${params.entityLabel === 'meta' ? 'da meta' : 'do marco'}.`
    : trimmedTitle.length > 200
      ? 'Use no máximo 200 caracteres.'
      : '';
  const categoryError =
    params.category && params.category.trim().length > 60 ? 'A categoria deve ter no máximo 60 caracteres.' : '';
  const dateError = validateGoalDates(params.startDate, params.dueDate);
  return { titleError, categoryError, dateError };
}
