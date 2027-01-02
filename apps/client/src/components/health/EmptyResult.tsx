import type { ReactNode } from 'react';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';

/** The compact empty state of a search or a list: what is missing and the next thing to do. */
export function EmptyResult({ title, description, children, role = 'status' }: { title: string; description: string; children?: ReactNode; role?: 'status' | 'alert' }) {
  return (
    <Empty className="flex-none gap-3 px-2 py-6 md:p-6">
      <EmptyHeader role={role} className="gap-1">
        <EmptyTitle className="break-words text-sm font-medium tracking-normal">{title}</EmptyTitle>
        <EmptyDescription className="text-xs">{description}</EmptyDescription>
      </EmptyHeader>
      {children && <EmptyContent className="flex-row flex-wrap justify-center gap-2">{children}</EmptyContent>}
    </Empty>
  );
}
