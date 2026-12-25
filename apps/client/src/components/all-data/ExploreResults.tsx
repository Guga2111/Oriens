import { useState, type ReactNode } from "react";
import { HeaderActions } from "@/components/common/HeaderActions";
import { HeaderFilterPanel, type HeaderFilterSection } from "@/components/common/HeaderFilterPanel";
import { HeaderSearch } from "@/components/common/HeaderSearch";
import { ListLoading, ListPagination, type ListPage } from "@/components/common/ListPagination";
import { WorkFeedback } from "@/components/common/WorkFeedback";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Table } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import styles from "./explore-layout.module.css";

interface ExploreResultsProps {
  resources: "tarefas" | "projetos";
  emptyTitle: string;
  emptyDescription: string;
  search: { query: string; submit: (query: string) => void; inputLabel?: string };
  filters: { count: number; clear: () => void; sections: readonly HeaderFilterSection[] };
  pagination: ListPage;
  onPageChange: (page: number) => void;
  isLoading: boolean;
  hasRows: boolean;
  feedback?: { error: unknown; retry: () => void };
  children: ReactNode;
}

export function ExploreResults({ resources, emptyTitle, emptyDescription, search, filters, pagination,
  onPageChange, isLoading, hasRows, feedback, children }: ExploreResultsProps) {
  const [searchDraft, setSearchDraft] = useState({ query: search.query, value: search.query });
  if (searchDraft.query !== search.query) setSearchDraft({ query: search.query, value: search.query });
  const draft = searchDraft.query === search.query ? searchDraft.value : search.query;
  const setDraft = (value: string) => setSearchDraft({ query: search.query, value });
  const [searchOpen, setSearchOpen] = useState(Boolean(search.query));
  const count = filters.count + Number(Boolean(search.query));
  const clear = () => {
    setDraft("");
    setSearchOpen(false);
    filters.clear();
  };

  return (
    <div className={cn(styles.results, "flex min-w-0 flex-col gap-3")}>
      <HeaderActions>
        <HeaderSearch label={`Buscar ${resources}`} inputLabel={search.inputLabel ?? "Buscar por título"} placeholder="Buscar…"
          value={draft} onChange={setDraft} open={searchOpen} onOpenChange={setSearchOpen}
          onSubmit={() => search.submit(draft)} onClear={() => { if (search.query) search.submit(""); }} />
        <HeaderFilterPanel count={count} onClear={clear} description="Refine os resultados desta aba." sections={filters.sections} />
      </HeaderActions>

      {feedback && <WorkFeedback error={feedback.error} message={`Não foi possível atualizar ${resources === "tarefas" ? "as" : "os"} ${resources}.`}
        retry={feedback.retry} retryLabel="Tentar novamente" />}

      {children}
      {isLoading ? <ListLoading label={`Carregando ${resources}…`} /> : !hasRows && !feedback && (
        <Empty className="border border-solid">
          <EmptyHeader>
            <EmptyTitle>{count > 0 ? "Nenhum resultado encontrado" : emptyTitle}</EmptyTitle>
            <EmptyDescription>{count > 0 ? "Ajuste ou limpe os filtros para ver mais resultados." : emptyDescription}</EmptyDescription>
          </EmptyHeader>
          {count > 0 && <Button type="button" variant="outline" size="sm" onClick={clear}>Limpar filtros</Button>}
        </Empty>
      )}

      {!isLoading && pagination.totalElements > 0 && <ListPagination resources={resources} pagination={pagination} onPageChange={onPageChange} />}
    </div>
  );
}

export function ExploreTable({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={cn(styles.table, "rounded-lg border bg-card")}>
      <Table aria-label={label} className="table-fixed [&_th:not(:last-child)]:border-r [&_td:not(:last-child)]:border-r [&_thead]:bg-muted/50 [&_th]:h-11 [&_th]:whitespace-nowrap [&_th]:px-3 [&_th]:text-xs [&_td]:px-3 [&_td]:py-1 [&_tbody_tr]:h-11">
        {children}
      </Table>
    </div>
  );
}

export function ExploreList({ label, ordering, children }: { label: string; ordering: ReactNode; children: ReactNode }) {
  return (
    <div className={cn("gap-2", styles.list)}>
      {ordering}
      <ul aria-label={label} className="divide-y rounded-lg border bg-card empty:hidden">{children}</ul>
    </div>
  );
}
