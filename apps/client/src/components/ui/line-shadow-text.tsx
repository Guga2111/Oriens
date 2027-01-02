import { cn } from "@/lib/utils";

/** Texto de conquista com sombra de linhas diagonais. Para títulos grandes e raros, como um recorde. */
function LineShadowText({ children, className }: { children: string; className?: string }) {
  return (
    <span data-text={children} className={cn("t-line-shadow", className)}>
      {children}
    </span>
  );
}

export { LineShadowText };
