import { useId, useRef, useState, type DragEvent } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { PHOTO_ACCEPT, preparePhoto } from '@/lib/photo';
import { cn } from '@/lib/utils';
import type { PhotoPosition } from '@/types/health';

/** A photo on screen: a new one still to send, or one that is already saved. */
export type DraftPhoto = { url: string; file: File | null };
export type DraftPhotos = Record<PhotoPosition, DraftPhoto | null>;

const SLOTS: { position: PhotoPosition; label: string; of: string }[] = [
  { position: 'START', label: 'Início', of: 'do início' }, { position: 'END', label: 'Fim', of: 'do fim' },
];

/** The start and the end of the movement, side by side: the two frames that the demonstration alternates. */
export function MovementPhotos({ photos, onPhoto, loading, onLoading }: {
  photos: DraftPhotos; onPhoto: (position: PhotoPosition, photo: DraftPhoto | null) => void; loading: boolean; onLoading: (loading: boolean) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  /** The slot that takes the next file chosen. */
  const target = useRef<PhotoPosition>('START');
  const [over, setOver] = useState<PhotoPosition | null>(null);
  const [refused, setRefused] = useState(false);

  const add = async (position: PhotoPosition, files: File[]) => {
    if (!files.length || loading) return;
    setRefused(false);
    onLoading(true);
    // Two photos at once also fill the other slot, when it is empty.
    const free = photos[position === 'START' ? 'END' : 'START'] === null;
    const picks = files.length > 1 && free ? [{ slot: 'START' as const, file: files[0] }, { slot: 'END' as const, file: files[1] }] : [{ slot: position, file: files[0] }];
    const results = await Promise.allSettled(picks.map(async ({ slot, file }) => {
      const ready = await preparePhoto(file);
      onPhoto(slot, { url: URL.createObjectURL(ready), file: ready });
    }));
    setRefused(results.some(({ status }) => status === 'rejected'));
    onLoading(false);
  };
  const drop = (position: PhotoPosition) => (event: DragEvent) => {
    event.preventDefault();
    setOver(null);
    void add(position, Array.from(event.dataTransfer.files));
  };

  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <span id={id} className="text-sm font-medium">Fotos do movimento</span>
        <span className="text-xs text-muted-foreground">Opcional</span>
      </div>
      <Input ref={input} type="file" multiple accept={PHOTO_ACCEPT} aria-label="Arquivos das fotos do movimento" tabIndex={-1} className="sr-only"
        onChange={event => { void add(target.current, Array.from(event.target.files ?? [])); event.target.value = ''; }} />
      <div className="grid grid-cols-2 gap-3">
        {SLOTS.map(({ position, label, of }) => {
          const photo = photos[position];
          return (
            <div key={position} className="relative">
              <SurfaceButton aria-label={`${photo ? 'Trocar' : 'Adicionar'} foto ${of}`} disabled={loading}
                onClick={() => { target.current = position; input.current?.click(); }}
                onDragOver={event => { event.preventDefault(); setOver(position); }} onDragLeave={() => setOver(null)} onDrop={drop(position)}
                className={cn('relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-input active:scale-100',
                  !photo && 'border-dashed text-muted-foreground hover:bg-muted/50 hover:text-foreground', over === position && 'border-ring bg-accent')}>
                {photo ? (
                  <><img src={photo.url} alt="" className="size-full object-cover" /><Badge variant="overlay" className="absolute bottom-2 left-2">{label}</Badge></>
                ) : (
                  <span className="flex size-full flex-col items-center justify-center gap-1">
                    {loading ? <Spinner /> : <ImagePlus aria-hidden />}
                    <span className="mt-1 text-sm font-medium text-foreground">{label}</span>
                    <span className="text-xs"><span className="md:hidden">Adicionar foto</span><span className="max-md:hidden">Escolher ou arrastar</span></span>
                  </span>
                )}
              </SurfaceButton>
              {photo && (
                <Button type="button" variant="overlay" size="icon" aria-label={`Remover foto ${of}`} onClick={() => onPhoto(position, null)} className="absolute right-2 top-2 max-md:size-11"><X aria-hidden /></Button>
              )}
            </div>
          );
        })}
      </div>
      {refused ? <p role="alert" className="text-xs text-now">Não foi possível abrir essa foto. Use JPG, PNG ou WebP.</p>
        : <p className="text-xs text-muted-foreground">Com as duas, a demonstração alterna entre início e fim.</p>}
    </div>
  );
}
