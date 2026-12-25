import { useState } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { ListLoading, ListPagination } from "@/components/common/ListPagination";
import { PageHeader } from "@/components/common/PageHeader";
import { WorkFeedback } from "@/components/common/WorkFeedback";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { KpiStrip, type KpiStripItem } from "@/components/statistics/KpiStrip";
import { Users } from "lucide-react";
import { useAdminUsers, useUserRoleChange, useUserTotals } from "@/hooks/useAdmin";
import { USER_ROLE } from "@/lib/labels";
import type { AdminUser } from "@/types/admin";

export default function AdminManagementPage() {
  const isMobile = useMediaQuery("(max-width: 767px)");
  const { list, setPage } = useAdminUsers();
  const totals = useUserTotals();
  const roleChange = useUserRoleChange();
  const users = list.data?.content ?? [];
  const [selectedRole, setSelectedRole] = useState<AdminUser["role"] | "">("");
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  const closeDialog = () => {
    setSelectedRole("");
    setSelectedUserId(null);
  };

  const renderRoleAction = (user: AdminUser) => (
<Dialog open={selectedUserId === user.id} onOpenChange={(open) => { if (!open) closeDialog(); }}>
                              <DialogTrigger asChild>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setSelectedUserId(user.id);
                                    setSelectedRole(user.role);
                                  }}
                                >
                                  Alterar
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>Alterar permissão</DialogTitle>
                                  <DialogDescription>
                                    Usuário: {user.name} ({user.email})
                                  </DialogDescription>
                                </DialogHeader>
                                <div className="flex flex-col gap-4 py-4">
                                  <div className="flex flex-col gap-2">
                                    <Label htmlFor="user-role">
                                      Nova permissão
                                    </Label>
                                    <Select
                                      value={selectedRole}
                                      onValueChange={(role) => setSelectedRole(role as AdminUser["role"])}
                                    >
                                      <SelectTrigger id="user-role">
                                        <SelectValue placeholder="Selecione uma permissão" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="USER">
                                          Usuário
                                        </SelectItem>
                                        <SelectItem value="ADMIN">
                                          Administrador
                                        </SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>

                                  <div className="flex justify-end gap-2">
                                    <Button
                                      variant="outline"
                                      onClick={closeDialog}
                                    >
                                      Cancelar
                                    </Button>
                                    <Button
                                      disabled={roleChange.isPending}
                                      onClick={() => {
                                        if (selectedUserId && selectedRole) {
                                          roleChange.mutate(
                                            { id: selectedUserId, role: selectedRole },
                                            { onSuccess: closeDialog }
                                          );
                                        }
                                      }}
                                    >
                                      Confirmar
                                    </Button>
                                  </div>
                                </div>
                              </DialogContent>
                            </Dialog>
  );

  const kpis: KpiStripItem[] = [
    {
      label: "Total de usuários",
      value: String(totals.data?.total ?? 0),
      goodDirection: "up",
      description: "Contas registradas",
    },
    {
      label: "Usuários",
      value: String(totals.data?.users ?? 0),
      goodDirection: "up",
      description: "Com acesso padrão",
    },
    {
      label: "Administradores",
      value: String(totals.data?.admins ?? 0),
      goodDirection: "up",
      description: "Com acesso completo",
    },
  ];

  return (
    <div className="min-w-0 w-full">
      <div className="flex min-w-0 w-full flex-col gap-6">
        <PageHeader
          title="Gerenciar permissões"
          description="Gerencie as permissões e papéis dos usuários"
        />

        <Separator />

        {totals.isError && (
          <WorkFeedback
            error={totals.error}
            message="Não foi possível atualizar os totais."
            retry={() => void totals.refetch()}
          />
        )}
        {(totals.data || totals.isPending) && (
          <KpiStrip items={kpis} isLoading={totals.isPending} />
        )}

        <Card>
          <CardHeader>
            <CardTitle>Usuários</CardTitle>
            <CardDescription>
              Selecione um usuário para alterar suas permissões
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3" aria-busy={list.isPlaceholderData}>
            {list.isError && (
              <WorkFeedback
                error={list.error}
                message="Não foi possível atualizar os usuários."
                retry={() => void list.refetch()}
              />
            )}
            {list.isPending ? (
              <ListLoading label="Carregando usuários…" />
            ) : users.length > 0 ? isMobile ? (
              <ul aria-label="Lista de usuários" className="divide-y rounded-lg border">
                {users.map((user) => (
                  <li key={user.id} className="flex min-w-0 flex-col gap-2 p-3">
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <span className="min-w-0 truncate font-medium">{user.name}</span>
                      <Badge variant={USER_ROLE[user.role].badge}>{USER_ROLE[user.role].label}</Badge>
                    </div>
                    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="min-w-0 flex-1 truncate text-muted-foreground" title={user.email}>{user.email}</span>
                      {renderRoleAction(user)}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[80px]">ID</TableHead>
                      <TableHead>Nome</TableHead>
                      <TableHead>E-mail</TableHead>
                      <TableHead>Permissão</TableHead>
                      <TableHead className="text-right">Data de criação</TableHead>
                      <TableHead className="w-[140px] text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {user.id}
                        </TableCell>
                        <TableCell className="font-medium">{user.name}</TableCell>
                        <TableCell className="text-sm">{user.email}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              USER_ROLE[
                                user.role
                              ].badge
                            }
                          >
                            {USER_ROLE[user.role].label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right text-sm tabular-nums text-muted-foreground">
                          {new Date(user.createdAt).toLocaleDateString("pt-BR")}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end">
                            {renderRoleAction(user)}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : !list.isError && (
              <Empty className="border-0 p-0">
                <EmptyHeader>
                  <EmptyTitle className="text-base">
                    Nenhum usuário encontrado
                  </EmptyTitle>
                  <EmptyDescription>
                    As contas registradas aparecem aqui.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
            {list.data && list.data.totalElements > 0 && (
              <ListPagination
                resources="usuários"
                pagination={{ ...list.data, page: list.data.number }}
                onPageChange={setPage}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
