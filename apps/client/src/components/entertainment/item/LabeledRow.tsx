import type { ReactNode } from 'react';

const ROW = 'flex flex-wrap items-center gap-1.5';
const LABEL = 'w-24 text-sm text-muted-foreground';

/** A row of chips (list items) under a label, in the sections about where to watch, play or buy. */
export function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={ROW}>
      <span aria-hidden className={LABEL}>{label}</span>
      <ul aria-label={label} className="flex min-w-0 max-w-full flex-wrap gap-1.5">{children}</ul>
    </div>
  );
}

/** The same row with a plain text value. */
export function TextRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className={ROW}>
      <span className={LABEL}>{label}</span>
      <span className="text-sm tabular-nums">{children}</span>
    </p>
  );
}

/** The same row with links to pages outside the app. */
export function LinkRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className={ROW}>
      <span aria-hidden className={LABEL}>{label}</span>
      {children}
    </div>
  );
}
