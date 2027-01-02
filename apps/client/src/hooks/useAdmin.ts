import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { workKey } from '@/hooks/useWork';
import { adminService } from '@/services/adminService';
import type { AdminPage, AdminUser, SupportStatus } from '@/types/admin';

const TICKETS = 'admin/tickets';
const USERS = 'admin/users';

/**
 * A server page and its position. While another page of the same filter loads, the current rows stay on screen.
 * An action can empty the last page, so a page that no longer exists gives way to the last one that does.
 */
function useAdminPage<Row>(
  family: string, filter: string | null, load: (page: number, signal: AbortSignal) => Promise<AdminPage<Row>>,
) {
  const { userId } = useAuth();
  const [page, setPage] = useState(0);
  const list = useQuery({
    queryKey: workKey(userId, family, 'list', filter, page), enabled: userId !== null, refetchInterval: false,
    queryFn: ({ signal }) => load(page, signal),
    placeholderData: (previous, query) =>
      query?.queryKey[1] === userId && query.queryKey[4] === filter && previous?.content.length ? previous : undefined,
  });
  const { data, isPlaceholderData, isFetching } = list;
  if (data && !isPlaceholderData && !isFetching && page > 0 && page >= data.totalPages) setPage(Math.max(0, data.totalPages - 1));
  return { list, setPage };
}

export function useAdminTickets(status: SupportStatus | null) {
  return useAdminPage(TICKETS, status, (page, signal) => adminService.tickets(status, page, signal));
}

export function useTicketStats() {
  const { userId } = useAuth();
  return useQuery({ queryKey: workKey(userId, TICKETS, 'stats'), enabled: userId !== null, refetchInterval: false,
    queryFn: ({ signal }) => adminService.ticketStats(signal) });
}

export function useTicketStatusChange() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: SupportStatus }) => adminService.setTicketStatus(id, status),
    onSuccess: () => {
      toast.success('Status atualizado com sucesso');
      return client.invalidateQueries({ queryKey: workKey(userId, TICKETS) });
    },
    onError: () => toast.error('Erro ao atualizar status'),
  });
}

export function useAdminUsers() {
  return useAdminPage(USERS, null, adminService.users);
}

export function useUserTotals() {
  const { userId } = useAuth();
  return useQuery({ queryKey: workKey(userId, USERS, 'totals'), enabled: userId !== null, refetchInterval: false,
    queryFn: ({ signal }) => adminService.userTotals(signal) });
}

export function useUserRoleChange() {
  const { userId } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role }: { id: number; role: AdminUser['role'] }) => adminService.setUserRole(id, role),
    onSuccess: () => {
      toast.success('Permissão atualizada');
      void client.invalidateQueries({ queryKey: workKey(userId, USERS) });
    },
    onError: () => toast.error('Erro ao atualizar permissão do usuário'),
  });
}
