import * as React from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Linha, card ou miniatura clicável: o `Button` do Oriens (foco, teclado, estados) sem altura, padding e
 * alinhamento de rótulo, porque o conteúdo é uma composição própria. Para ações com texto ou ícone, use `Button`.
 */
export const ButtonSurface = React.forwardRef<HTMLButtonElement, Omit<ButtonProps, "variant" | "size">>(
  ({ className, ...props }, ref) => (
    <Button
      ref={ref}
      type="button"
      variant="ghost"
      className={cn(
        "block h-auto items-stretch justify-start gap-0 whitespace-normal p-0 text-left font-normal hover:no-underline focus-visible:ring-offset-0 max-md:min-h-0 max-md:min-w-0",
        className,
      )}
      {...props}
    />
  ),
);
ButtonSurface.displayName = "ButtonSurface";
