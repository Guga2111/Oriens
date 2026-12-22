import type { ReactNode } from 'react';

/** A titled section of the item page's main column. */
export function ItemSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 first:mt-0">
      <h2 className="mb-3 text-base font-semibold leading-6 tracking-[-0.01em]">{title}</h2>
      {children}
    </section>
  );
}
