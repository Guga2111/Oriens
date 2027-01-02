import { useEffect, useState, type ReactNode, type SyntheticEvent } from 'react';
import { Dumbbell, Pause, Play } from 'lucide-react';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { Demonstration } from '@/hooks/useExercises';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';
import { mediaUrl } from '@/services/workoutService';
import type { CatalogExercise, CustomExercise } from '@/types/health';

/** The two photos take turns, as the start and the end of the movement. */
const FRAME_MS = 950;

type Media = { still: string[]; animation: string | null };
const mediaOf = (catalog: CatalogExercise | null, custom: CustomExercise | null): Media => (catalog
  ? { still: [catalog.posterUrl], animation: catalog.animationUrl }
  : { still: [custom?.startPhoto?.url, custom?.endPhoto?.url].filter((url): url is string => !!url), animation: null });

function Frame({ src, shown, paper, onError }: { src: string; shown: boolean; paper: boolean; onError: () => void }) {
  // A photo taken with the phone upright shows whole: cropped, the movement would be lost.
  const [portrait, setPortrait] = useState(false);
  const measure = ({ currentTarget: { naturalHeight, naturalWidth } }: SyntheticEvent<HTMLImageElement>) => setPortrait(naturalHeight > naturalWidth);
  return (
    <img src={mediaUrl(src)} alt="" onError={onError} onLoad={measure}
      className={cn('absolute inset-0 size-full transition-opacity duration-200', portrait ? 'object-contain' : 'object-cover', paper && 'dark:brightness-90', shown ? 'opacity-100' : 'opacity-0')} />
  );
}

/** The demonstration of an exercise. Touching it pauses; `action` sits in the corner. */
export function ExerciseMedia({ name, demonstration, action, className }: { name: string; demonstration: Demonstration; action?: ReactNode; className?: string }) {
  const { catalog, custom, isPending, isError, refetch } = demonstration;
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [choice, setChoice] = useState<'play' | 'pause' | null>(null);
  const [turn, setTurn] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);
  const { still, animation } = mediaOf(catalog, custom);
  const paused = choice ? choice === 'pause' : reducedMotion;
  const moves = animation !== null || still.length > 1;
  const taking = still.length > 1 && !paused;
  useEffect(() => {
    if (!taking) return;
    const timer = window.setInterval(() => setTurn(before => 1 - before), FRAME_MS);
    return () => window.clearInterval(timer);
  }, [taking]);

  const frames = animation && !paused ? [animation] : still;
  const signature = frames.join('|');
  const broken = isError ? !frames.length : failed === signature;
  const frameClass = cn('relative mx-auto block aspect-[4/3] w-full max-w-[25rem] overflow-hidden rounded-xl bg-muted', className);

  if (isPending) return <Skeleton role="status" aria-label="Carregando demonstração" className={frameClass} />;
  if (broken) return (
    <div className={frameClass}>
      <div role="alert" className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center text-xs text-muted-foreground">
        <p>Não foi possível carregar a demonstração de {name}.</p>
        <Button type="button" size="sm" variant="outline" onClick={() => { setFailed(null); refetch(); }}>Tentar de novo</Button>
      </div>
      {action && <div className="absolute bottom-2.5 right-2.5">{action}</div>}
    </div>
  );
  if (!frames.length) return (
    <div className={frameClass}>
      <div className="flex size-full flex-col items-center justify-center gap-2 p-6 text-center text-xs text-muted-foreground">
        <Dumbbell className="size-6" aria-hidden /><p>Este exercício não tem foto.</p>
      </div>
      {action && <div className="absolute bottom-2.5 right-2.5">{action}</div>}
    </div>
  );
  return (
    <div className={frameClass}>
      <SurfaceButton onClick={() => setChoice(paused ? 'play' : 'pause')} disabled={!moves}
        aria-label={!moves ? `Foto de ${name}` : `${paused ? 'Ver' : 'Pausar'} demonstração de ${name}`}
        className="absolute inset-0 size-full focus-visible:ring-inset active:scale-100 disabled:cursor-default disabled:opacity-100">
        {frames.map((src, index) => (
          <Frame key={index} src={src} paper={catalog !== null} shown={frames.length === 1 || index === turn} onError={() => setFailed(signature)} />
        ))}
      </SurfaceButton>
      {still.length > 1 && (
        <span aria-hidden className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-md border border-border bg-popover/90 px-2 py-1 text-2xs font-medium tabular-nums text-popover-foreground">
          {paused ? 'Pausado' : turn === 0 ? '1/2 · Início' : '2/2 · Fim'}
        </span>
      )}
      <div className="pointer-events-none absolute bottom-2.5 right-2.5 flex items-center gap-1.5 [&>*]:pointer-events-auto">
        {moves && (
          <span aria-hidden className="!pointer-events-none flex size-9 items-center justify-center rounded-lg border border-border bg-popover/90 text-popover-foreground">
            {paused ? <Play className="size-3.5 fill-current" /> : <Pause className="size-3.5 fill-current" />}
          </span>
        )}
        {action}
      </div>
    </div>
  );
}

const LINK = 'underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
/** The credit that the licence of the catalogue asks for, wherever its animations show. */
export function MediaCredit({ catalog, className }: { catalog: CatalogExercise | null; className?: string }) {
  if (!catalog) return null;
  const { title, author, url, license, licenseUrl, changes } = catalog.attribution;
  return (
    <p className={cn('text-2xs leading-relaxed text-muted-foreground', className)}>
      Demonstração: <a href={url} target="_blank" rel="noreferrer" className={LINK}>{title}</a>, de {author}, licença{' '}
      <a href={licenseUrl} target="_blank" rel="noreferrer" className={LINK}>{license}</a>. {changes}
    </p>
  );
}
