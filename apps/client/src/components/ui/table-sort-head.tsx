import * as React from "react";
import { ArrowUp, ChevronsUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { TableHead } from "@/components/ui/table";

/** Cabeçalho que ordena a coluna. `direction` só vem na coluna que manda na ordem atual. */
function TableSortHead({ direction, onSort, className, children }: {
  direction?: "asc" | "desc";
  onSort: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <TableHead scope="col" className={className} aria-sort={direction ? (direction === "asc" ? "ascending" : "descending") : undefined}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="min-h-8 w-full justify-between gap-1 px-0 text-left text-muted-foreground hover:no-underline focus-visible:ring-offset-0 active:scale-100 [&_svg]:size-3.5"
        onClick={onSort}
      >
        {children}
        {direction ? <ArrowUp aria-hidden className="t-sort-arrow" data-direction={direction} /> : <ChevronsUpDown aria-hidden />}
      </Button>
    </TableHead>
  );
}

export { TableSortHead };
