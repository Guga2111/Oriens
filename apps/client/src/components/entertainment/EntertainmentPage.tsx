import type { ReactNode } from 'react';
import { EntertainmentAttribution } from './EntertainmentAttribution';

/** A Lazer page: the breadcrumb names it, the h1 stays for screen readers, and the source credits close it. */
export function EntertainmentPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full min-w-0 max-w-7xl flex-col">
      <h1 className="sr-only">{title}</h1>
      {children}
      <EntertainmentAttribution />
    </div>
  );
}
