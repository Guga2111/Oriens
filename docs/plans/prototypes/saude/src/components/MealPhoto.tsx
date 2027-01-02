import { Utensils } from "lucide-react";
import { cn } from "@/lib/utils";

/** Foto da refeição ou um marcador neutro; decorativa, porque o nome fica ao lado */
export function MealPhoto({ src, className }: { src?: string; className?: string }) {
  return src ? (
    <img src={src} alt="" className={cn("shrink-0 rounded-lg object-cover", className)} />
  ) : (
    <span className={cn("flex shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground", className)} aria-hidden>
      <Utensils className="size-5" />
    </span>
  );
}
