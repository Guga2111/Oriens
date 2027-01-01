import type { Icon } from '@phosphor-icons/react';
import { BarbellIcon } from '@phosphor-icons/react/dist/csr/Barbell';
import { ChartDonutIcon } from '@phosphor-icons/react/dist/csr/ChartDonut';
import { PopcornIcon } from '@phosphor-icons/react/dist/csr/Popcorn';
import { ReadCvLogoIcon } from '@phosphor-icons/react/dist/csr/ReadCvLogo';
import { TipJarIcon } from '@phosphor-icons/react/dist/csr/TipJar';
import {
  Briefcase, CalendarCheck, CalendarDays, ChartLine, Dumbbell, Flag, Headset,
  History, House, Layers2, Library, LifeBuoy, PiggyBank, Landmark, ReceiptText, Repeat, Search, Settings, Shield, Telescope, TrendingUp, Utensils, type LucideIcon,
} from 'lucide-react';
import { HEALTH_ENABLED } from '@/lib/features';

type ContextNavItem = {
  label: string;
  icon: LucideIcon;
  url: string;
  prefixes?: string[];
};

type AppContext = {
  id: 'work' | 'financial' | 'statistics' | 'entertainment' | 'health' | 'settings';
  label: string;
  railLabel: string;
  icon: Icon | LucideIcon;
  prefixes: string[];
  items: ContextNavItem[];
  adminItems?: ContextNavItem[];
};

const healthContext: AppContext = {
  id: 'health', label: 'Saúde', railLabel: 'Saúde', icon: BarbellIcon, prefixes: ['/health'],
  items: [
    { label: 'Resumo', icon: House, url: '/health' },
    { label: 'Treinos', icon: Dumbbell, url: '/health/workouts' },
    { label: 'Dieta', icon: Utensils, url: '/health/nutrition' },
    { label: 'Evolução', icon: TrendingUp, url: '/health/evolution' },
  ],
};

export const appContexts: AppContext[] = [
  {
    id: 'work', label: 'Trabalho', railLabel: 'Trabalho', icon: ReadCvLogoIcon,
    prefixes: ['/home', '/tasks', '/projects', '/goals', '/habits', '/all-data'],
    items: [
      { label: 'Início', icon: House, url: '/home' },
      { label: 'Hoje', icon: CalendarCheck, url: '/tasks' },
      { label: 'Projetos', icon: Briefcase, url: '/projects', prefixes: ['/tasks/project'] },
      { label: 'Metas', icon: Flag, url: '/goals' },
      { label: 'Hábitos', icon: Repeat, url: '/habits' },
      { label: 'Explorar', icon: Telescope, url: '/all-data' },
    ],
  },
  {
    id: 'financial', label: 'Financeiro', railLabel: 'Finanças', icon: TipJarIcon, prefixes: ['/financial'],
    items: [
      { label: 'Visão geral', icon: PiggyBank, url: '/financial' },
      { label: 'Lançamentos', icon: ReceiptText, url: '/financial/entries' },
      { label: 'Investimentos', icon: Landmark, url: '/financial/investments' },
    ],
  },
  {
    id: 'statistics', label: 'Estatísticas', railLabel: 'Métricas', icon: ChartDonutIcon, prefixes: ['/stats'],
    items: [{ label: 'Visão geral', icon: ChartLine, url: '/stats' }],
  },
  {
    id: 'entertainment', label: 'Lazer', railLabel: 'Lazer', icon: PopcornIcon, prefixes: ['/entertainment'],
    items: [
      { label: 'Resumo', icon: House, url: '/entertainment' },
      { label: 'Minha lista', icon: Library, url: '/entertainment/library', prefixes: ['/entertainment/library'] },
      { label: 'Buscar', icon: Search, url: '/entertainment/search' },
      { label: 'Lançamentos', icon: CalendarDays, url: '/entertainment/releases' },
      { label: 'Coleções', icon: Layers2, url: '/entertainment/collections', prefixes: ['/entertainment/collections'] },
      { label: 'Histórico', icon: History, url: '/entertainment/history' },
    ],
  },
  ...(HEALTH_ENABLED ? [healthContext] : []),
  {
    id: 'settings', label: 'Configurações', railLabel: 'Ajustes', icon: Settings,
    prefixes: ['/config', '/support', '/admin'],
    items: [
      { label: 'Configurações', icon: Settings, url: '/config' },
      { label: 'Ajuda & Suporte', icon: LifeBuoy, url: '/support' },
    ],
    adminItems: [
      { label: 'Dashboard de Suporte', icon: Headset, url: '/admin/support' },
      { label: 'Gerenciar Admins', icon: Shield, url: '/admin/management' },
    ],
  },
];

function matchesPrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function getAppContext(pathname: string) {
  return appContexts.find(context => context.prefixes.some(prefix => matchesPrefix(pathname, prefix))) ?? appContexts[0];
}

export function isContextItemActive(item: ContextNavItem, pathname: string) {
  return pathname.replace(/\/$/, '') === item.url || item.prefixes?.some(prefix => matchesPrefix(pathname, prefix)) === true;
}

/** The navigation item for the current page, across every context, so the header can show its icon. */
export function getContextItem(pathname: string) {
  return appContexts
    .flatMap(context => [...context.items, ...(context.adminItems ?? [])])
    .find(item => isContextItemActive(item, pathname));
}
