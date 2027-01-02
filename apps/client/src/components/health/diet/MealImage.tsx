import { Utensils } from 'lucide-react';
import { useSignedImage } from '@/hooks/useSignedImage';
import { cn } from '@/lib/utils';
import { mediaUrl } from '@/services/workoutService';
import type { MealPhoto } from '@/types/health';

/** The photo of a saved meal, or a neutral mark without one. It is decorative: the name is always beside it. */
export function MealImage({ photo, className }: { photo: MealPhoto | null; className?: string }) {
  const { src, onError } = useSignedImage(photo?.url ?? null, true);
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground', className)}>
      {src ? <img src={mediaUrl(src)} alt="" loading="lazy" onError={onError} className="size-full min-h-0 min-w-0 object-cover" /> : <Utensils className="size-5" aria-hidden />}
    </span>
  );
}
