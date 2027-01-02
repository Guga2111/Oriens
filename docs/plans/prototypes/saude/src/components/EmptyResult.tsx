import type { ReactNode } from "react";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

/** Estado vazio compacto de buscas e listas: diz o que faltou e oferece a próxima ação. */
export function EmptyResult({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <Empty className="flex-none gap-3 px-2 py-6 md:p-6">
      <EmptyHeader role="status" className="gap-1">
        <EmptyTitle className="break-words text-sm font-medium tracking-normal">{title}</EmptyTitle>
        <EmptyDescription className="text-xs">{description}</EmptyDescription>
      </EmptyHeader>
      {children && <EmptyContent className="flex-row flex-wrap justify-center gap-2">{children}</EmptyContent>}
    </Empty>
  );
}
