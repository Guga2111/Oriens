import { useState } from "react";
import { Dumbbell } from "lucide-react";
import { cn } from "@/lib/utils";

/** Miniatura do exercício; sem foto ou se ela falhar, mostra um marcador neutro. Decorativa: o nome fica ao lado */
export function ExercisePhoto({ src, className }: { src?: string; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden bg-muted text-muted-foreground", className)}>
      {src && failed !== src ? (
        <img src={src} alt="" loading="lazy" onError={() => setFailed(src)} className="size-full min-h-0 min-w-0 object-cover" />
      ) : (
        <Dumbbell className="size-4" aria-hidden />
      )}
    </span>
  );
}
