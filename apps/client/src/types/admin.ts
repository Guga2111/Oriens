import type { Schema } from '@/api/schema';

export type SupportTicket = Schema<'SupportTicketView'>;
export type SupportStatus = SupportTicket['status'];
export type SupportStats = Schema<'SupportDashboardStatsDTO'>;
export type AdminUser = Schema<'UserView'>;
export type UserRoleTotals = Schema<'UserRoleTotals'>;
export type AdminPage<T> = Omit<Schema<'PageResponseUserView'>, 'content'> & { content: T[] };
