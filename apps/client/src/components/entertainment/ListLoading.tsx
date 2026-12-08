import { Skeleton } from '@/components/ui/skeleton';

/** Skeleton rows of a list card (thumbnail, title and a short line) while a Lazer list loads. */
export function ListLoading({ label, rows }: { label: string; rows: number }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <ul aria-hidden className="divide-y rounded-lg border bg-card">
        {Array.from({ length: rows }, (_, row) => (
          <li key={row} className="flex items-center gap-3 p-3">
            <Skeleton className="h-[2.625rem] w-7 motion-reduce:animate-none" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-[45%] motion-reduce:animate-none" />
              <Skeleton className="h-3 w-1/4 motion-reduce:animate-none" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
