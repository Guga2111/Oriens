import { cn } from "@/lib/utils";

/** Check que gira, sobe e se desenha ao aparecer. Tamanho, cor e fundo vêm de `className`; troque a `key` para repetir. */
function SuccessCheck({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("t-check inline-flex size-4 shrink-0 items-center justify-center", className)}>
      <CheckPath className="size-full" />
    </span>
  );
}

/** O traço do check com comprimento 1, que as animações desenham */
function CheckPath({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn("overflow-visible", className)} aria-hidden>
      <path d="M4.5 12.75L9.5 17.75L19.5 6.75" pathLength={1} stroke="currentColor" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export { CheckPath, SuccessCheck };
