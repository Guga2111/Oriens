import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";

export interface ListPage {
  page: number;
  size: number;
  totalPages: number;
  totalElements: number;
}

export function ListLoading({ label }: { label: string }) {
  return (
    <div role="status" className="divide-y rounded-lg border bg-card">
      <span className="sr-only">{label}</span>
      {[0, 1, 2, 3].map(row => (
        <div key={row} aria-hidden className="flex h-11 items-center justify-between gap-4 px-3">
          <Skeleton className="h-3 w-1/3 motion-reduce:animate-none" />
          <Skeleton className="h-3 w-1/6 motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

/** Position in a list paged by the server. `resources` is a regular plural in Portuguese, such as "tarefas". */
export function ListPagination({ resources, pagination, onPageChange }: {
  resources: string;
  pagination: ListPage;
  onPageChange: (page: number) => void;
}) {
  const { page, size, totalPages, totalElements } = pagination;
  const first = page * size + 1;
  const last = Math.min((page + 1) * size, totalElements);
  const format = new Intl.NumberFormat("pt-BR");
  const resourceLabel = totalElements === 1 ? resources.slice(0, -1) : resources;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <p role="status" className="text-sm tabular-nums text-muted-foreground">
        {first <= last ? `Mostrando ${format.format(first)} a ${format.format(last)} de ${format.format(totalElements)} ${resourceLabel}`
          : `${format.format(totalElements)} ${resourceLabel}`}
      </p>
      <Pagination aria-label={`Paginação de ${resources}`} className="mx-0 w-auto">
        <PaginationContent>
          <PaginationItem>
            <Button type="button" variant="outline" size="sm" onClick={() => onPageChange(page - 1)} disabled={page === 0} aria-label="Página anterior">
              <ChevronLeft aria-hidden /><span className="hidden sm:inline">Anterior</span>
            </Button>
          </PaginationItem>
          <PaginationItem>
            <span className="whitespace-nowrap px-1 text-sm tabular-nums text-muted-foreground">Página {page + 1} de {totalPages}</span>
          </PaginationItem>
          <PaginationItem>
            <Button type="button" variant="outline" size="sm" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages - 1} aria-label="Próxima página">
              <span className="hidden sm:inline">Próxima</span><ChevronRight aria-hidden />
            </Button>
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
