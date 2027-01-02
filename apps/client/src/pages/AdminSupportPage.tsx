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
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { KpiStrip, type KpiStripItem } from "@/components/statistics/KpiStrip";
import { Mail } from "lucide-react";
import { useAdminTickets, useTicketStats, useTicketStatusChange } from "@/hooks/useAdmin";
import { PRIORITY, SUPPORT_STATUS } from "@/lib/labels";
import type { SupportTicket } from "@/types/admin";

const FILTERS = [
  { value: "ALL", label: "Todos" },
  { value: "OPEN", label: "Abertos" },
  { value: "IN_PROGRESS", label: "Em andamento" },
  { value: "CLOSED", label: "Fechados" },
] as const;

export default function AdminSupportPage() {
  const isMobile = useMediaQuery("(max-width: 767px)");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["value"]>("ALL");
  const { list, setPage } = useAdminTickets(filter === "ALL" ? null : filter);
  const statsQuery = useTicketStats();
  const stats = statsQuery.data;
  const statusChange = useTicketStatusChange();
  const tickets = list.data?.content ?? [];

  const renderTicketActions = (ticket: SupportTicket) => (
<div className="flex justify-end gap-2">
                                {ticket.status !== "CLOSED" && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={statusChange.isPending}
                                    onClick={() =>
                                      statusChange.mutate({
                                        id: ticket.id,
                                        status: ticket.status === "OPEN"
                                          ? "IN_PROGRESS"
                                          : "CLOSED",
                                      })
                                    }
                                  >
                                    {ticket.status === "OPEN"
                                      ? "Iniciar"
                                      : "Fechar"}
                                  </Button>
                                )}
                                <Button asChild variant="ghost" size="icon">
                                  <a
                                    href={`mailto:${ticket.userEmail}?subject=${encodeURIComponent(
                                      `Re: ${ticket.subject}`
                                    )}`}
                                    aria-label={`Responder por e-mail para ${ticket.userEmail}`}
                                  >
                                    <Mail className="h-4 w-4" aria-hidden />
                                  </a>
                                </Button>
                              </div>
  );

  const kpis: KpiStripItem[] = stats
    ? [
        {
          label: "Total de tickets",
          value: String(stats.totalTickets),
          goodDirection: "down",
          description: "Tickets registrados",
        },
        {
          label: "Abertos",
          value: String(stats.openTickets),
          goodDirection: "down",
          description: "Aguardando resposta",
        },
        {
          label: "Em andamento",
          value: String(stats.inProgressTickets),
          goodDirection: "down",
          description: "Em resolução",
        },
        {
          label: "Fechados",
          value: String(stats.closedTickets),
          goodDirection: "up",
          description: "Resolvidos",
        },
      ]
    : [];

  return (
    <div className="min-w-0 w-full">
      <div className="flex min-w-0 w-full flex-col gap-6">
        <PageHeader
          title="Suporte"
          description="Gerencie e acompanhe os tickets de suporte dos usuários"
        />

        <Separator />

        {statsQuery.isError && (
          <WorkFeedback
            error={statsQuery.error}
            message="Não foi possível atualizar os totais."
            retry={() => void statsQuery.refetch()}
          />
        )}

        {stats && (
          <div className="flex flex-col gap-2">
            <KpiStrip items={kpis} />
            <p className="text-sm text-muted-foreground">
              Tempo médio de resolução:{" "}
              {stats.averageResolutionTime.toFixed(1)} h
            </p>
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Tickets de suporte</CardTitle>
            <CardDescription>
              Todos os tickets submetidos pelos usuários
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs
              value={filter}
              onValueChange={(value) => {
                setFilter(value as typeof filter);
                setPage(0);
              }}
              className="w-full"
            >
              <TabsList className="grid h-auto w-full grid-cols-2 max-md:h-auto md:grid-cols-4">
                {FILTERS.map(({ value, label }) => (
                  <TabsTrigger key={value} value={value}>
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>

              <TabsContent value={filter} className="flex flex-col gap-3" aria-busy={list.isPlaceholderData}>
                {list.isError && (
                  <WorkFeedback
                    error={list.error}
                    message="Não foi possível atualizar os tickets."
                    retry={() => void list.refetch()}
                  />
                )}
                {list.isPending ? (
                  <ListLoading label="Carregando tickets…" />
                ) : tickets.length > 0 ? isMobile ? (
                  <ul aria-label="Lista de tickets" className="divide-y rounded-lg border">
                    {tickets.map((ticket) => (
                      <li key={ticket.id} className="flex min-w-0 flex-col gap-2 p-3">
                        <div className="flex min-w-0 items-center justify-between gap-2">
                          <span className="min-w-0 truncate font-medium" title={ticket.subject}>{ticket.subject}</span>
                          <Badge variant={SUPPORT_STATUS[ticket.status].badge}>{SUPPORT_STATUS[ticket.status].label}</Badge>
                        </div>
                        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="min-w-0 flex-1 truncate text-muted-foreground" title={ticket.userEmail}>{ticket.userEmail}</span>
                          {renderTicketActions(ticket)}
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
                          <TableHead>Assunto</TableHead>
                          <TableHead>Usuário</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Prioridade</TableHead>
                          <TableHead className="text-right">Data</TableHead>
                          <TableHead className="w-[140px] text-right">
                            Ações
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {tickets.map((ticket) => (
                          <TableRow key={ticket.id}>
                            <TableCell className="tabular-nums text-muted-foreground">
                              #{ticket.id}
                            </TableCell>
                            <TableCell className="max-w-xs truncate font-medium">
                              {ticket.subject}
                            </TableCell>
                            <TableCell className="text-sm">
                              {ticket.userEmail}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  SUPPORT_STATUS[
                                    ticket.status
                                  ].badge
                                }
                              >
                                {
                                  SUPPORT_STATUS[
                                    ticket.status
                                  ].label
                                }
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  PRIORITY[
                                    ticket.priority
                                  ].badge
                                }
                              >
                                {
                                  PRIORITY[
                                    ticket.priority
                                  ].label
                                }
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right text-sm tabular-nums text-muted-foreground">
                              {new Date(ticket.createdAt).toLocaleDateString(
                                "pt-BR"
                              )}
                            </TableCell>
                            <TableCell>
                              {renderTicketActions(ticket)}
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
                        Nenhum ticket encontrado
                      </EmptyTitle>
                      <EmptyDescription>
                        Os tickets enviados pelos usuários aparecem aqui.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                )}
                {list.data && list.data.totalElements > 0 && (
                  <ListPagination
                    resources="tickets"
                    pagination={{ ...list.data, page: list.data.number }}
                    onPageChange={setPage}
                  />
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
