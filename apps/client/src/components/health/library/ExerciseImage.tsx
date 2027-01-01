import { Dumbbell } from 'lucide-react';
import { useSignedImage } from '@/hooks/useSignedImage';
import { cn } from '@/lib/utils';
import { mediaUrl } from '@/services/workoutService';
import type { Exercise } from '@/types/health';

/** The picture of an exercise, or a neutral mark without one. It is decorative: the name is always beside it. */
export function ExerciseImage({ exercise, className }: { exercise: Pick<Exercise, 'source' | 'thumbnailUrl'>; className?: string }) {
  const { source, thumbnailUrl } = exercise;
  const { src, onError } = useSignedImage(thumbnailUrl, source === 'CUSTOM');
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden bg-muted text-muted-foreground', className)}>
      {src ? (
        <img src={mediaUrl(src)} alt="" loading="lazy" onError={onError} className={cn('size-full min-h-0 min-w-0 object-cover', source === 'CATALOG' && 'dark:brightness-90')} />
      ) : (
        <Dumbbell className="size-4" aria-hidden />
      )}
    </span>
  );
}
