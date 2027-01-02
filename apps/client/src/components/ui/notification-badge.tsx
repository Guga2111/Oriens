import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Aviso sobre um ícone: chega deslizando e salta de novo a cada contagem nova. Sem `count`, é só o ponto. O botão
 * em volta precisa ser `relative` e dizer a quantidade no nome acessível.
 */
function NotificationBadge({ show, count, className }: { show: boolean; count?: number; className?: string }) {
  // Ao sair, mantém o número que estava à vista
  const [shown, setShown] = React.useState(count);
  if (show && shown !== count) setShown(count);

  return (
    <span aria-hidden className={cn("t-badge -right-1 -top-1", className)} data-open={show}>
      <span
        key={shown}
        className={cn(
          "t-badge-dot items-center justify-center rounded-full bg-primary text-2xs font-semibold tabular-nums text-primary-foreground",
          shown === undefined ? "size-2" : "h-4 min-w-4 px-1",
        )}
      >
        {shown}
      </span>
    </span>
  );
}

export { NotificationBadge };
