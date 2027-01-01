import { useRef, useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { useRenewLinks } from '@/hooks/useExercises';
import { cn } from '@/lib/utils';
import { mediaUrl } from '@/services/workoutService';
import type { Exercise } from '@/types/health';

const pathOf = (url: string | null) => url?.split('?')[0];

/**
 * The picture of an exercise, or a neutral mark without one. It is decorative: the name is always beside it. The link of
 * a photo is signed again at each read, so the first one stays until it expires, instead of loading the same photo again.
 */
export function ExerciseImage({ exercise, className }: { exercise: Pick<Exercise, 'source' | 'thumbnailUrl'>; className?: string }) {
  const { source, thumbnailUrl } = exercise;
  const [shown, setShown] = useState(thumbnailUrl);
  const [failed, setFailed] = useState<string | null>(null);
  const renewed = useRef(false);
  const renew = useRenewLinks();
  if (shown !== thumbnailUrl && (pathOf(shown) !== pathOf(thumbnailUrl) || failed === shown)) setShown(thumbnailUrl);

  const fail = () => {
    setFailed(shown);
    // Once: a photo that is really gone would ask for a new link forever.
    if (source !== 'CUSTOM' || renewed.current) return;
    renewed.current = true;
    renew();
  };
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden bg-muted text-muted-foreground', className)}>
      {shown && failed !== shown ? (
        <img src={mediaUrl(shown)} alt="" loading="lazy" onError={fail} className={cn('size-full min-h-0 min-w-0 object-cover', source === 'CATALOG' && 'dark:brightness-90')} />
      ) : (
        <Dumbbell className="size-4" aria-hidden />
      )}
    </span>
  );
}
