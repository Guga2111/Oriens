import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

/** A read-only property chip (h-6) as a list item: muted icon and text cut with an ellipsis; `label` is read aloud. */
export function PropertyChip({ icon: Icon, label, children }: { icon?: LucideIcon; label?: string; children: ReactNode }) {
  return (
    <li className="max-w-full">
      <Badge variant="chip" aria-label={label} className="max-w-full">
        {Icon && <Icon aria-hidden className="size-3 shrink-0 text-muted-foreground" />}
        <span className="truncate">{children}</span>
      </Badge>
    </li>
  );
}
