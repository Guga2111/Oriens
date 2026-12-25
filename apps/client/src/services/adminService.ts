import api from './api';
import type { AdminPage, AdminUser, SupportStats, SupportStatus, SupportTicket, UserRoleTotals } from '@/types/admin';

const PAGE_SIZE = 20;

export const adminService = {
  tickets: async (status: SupportStatus | null, page: number, signal?: AbortSignal) =>
    (await api.get<AdminPage<SupportTicket>>('/support/admin/tickets', { params: { page, size: PAGE_SIZE, ...(status ? { status } : {}) }, signal })).data,
  ticketStats: async (signal?: AbortSignal) => (await api.get<SupportStats>('/support/admin/stats', { signal })).data,
  setTicketStatus: async (id: number, status: SupportStatus) =>
    (await api.patch<SupportTicket>(`/support/ticket/${id}/status`, null, { params: { status } })).data,
  users: async (page: number, signal?: AbortSignal) =>
    (await api.get<AdminPage<AdminUser>>('/user/admin/all-users', { params: { page, size: PAGE_SIZE }, signal })).data,
  userTotals: async (signal?: AbortSignal) => (await api.get<UserRoleTotals>('/user/admin/stats', { signal })).data,
  setUserRole: async (id: number, role: AdminUser['role']) => (await api.patch<AdminUser>(`/user/admin/${id}/role/${role}`)).data,
};
