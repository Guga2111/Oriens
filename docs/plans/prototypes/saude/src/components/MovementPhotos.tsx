import { useId, useRef, useState, type DragEvent } from "react";
import { ImagePlus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { PHOTO_ACCEPT, preparePhoto } from "../data/photo";
import { ButtonSurface } from "./ButtonSurface";
import { useViewportModal } from "./ResponsiveModal";

/** Início e fim do movimento; undefined enquanto não há foto */
export type MovementFrames = [start?: string, end?: string];

const SLOTS = [
  { label: "Início", of: "do início" },
  { label: "Fim", of: "do fim" },
];

interface MovementPhotosProps {
  value: MovementFrames;
  onChange: (update: (prev: MovementFrames) => MovementFrames) => void;
  loading: boolean;
  onLoading: (loading: boolean) => void;
}

/** Duas fotos lado a lado: são os dois quadros que a demonstração alterna */
export function MovementPhotos({ value, onChange, loading, onLoading }: MovementPhotosProps) {
  const { isMobile } = useViewportModal();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  /** Quadro que recebe o próximo arquivo escolhido */
  const target = useRef(0);
  const [over, setOver] = useState<number | null>(null);
  const [error, setError] = useState(false);

  const setFrame = (slot: number, photo?: string) =>
    onChange((prev) => {
      const next: MovementFrames = [prev[0], prev[1]];
      next[slot] = photo;
      return next;
    });

  const addFiles = async (slot: number, files: File[]) => {
    if (!files.length || loading) return;
    setError(false);
    onLoading(true);
    // Escolher duas fotos de uma vez preenche também o outro quadro, se ele estiver vazio
    const other = 1 - slot;
    const picks = files.length > 1 && !value[other] ? [{ slot: 0, file: files[0] }, { slot: 1, file: files[1] }] : [{ slot, file: files[0] }];
    const results = await Promise.allSettled(picks.map(async (pick) => setFrame(pick.slot, await preparePhoto(pick.file))));
    setError(results.some((result) => result.status === "rejected"));
    onLoading(false);
  };

  const handleDrop = (slot: number) => (e: DragEvent) => {
    e.preventDefault();
    setOver(null);
    void addFiles(slot, Array.from(e.dataTransfer.files));
  };

  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <span id={id} className="text-sm font-medium">Fotos do movimento</span>
        <span className="text-xs text-muted-foreground">Opcional</span>
      </div>
      <Input
        ref={input}
        type="file"
        multiple
        accept={PHOTO_ACCEPT}
        aria-label="Arquivos das fotos do movimento"
        tabIndex={-1}
        className="sr-only"
        onChange={(e) => {
          void addFiles(target.current, Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <div className="grid grid-cols-2 gap-3">
        {SLOTS.map(({ label, of }, slot) => {
          const photo = value[slot];
          return (
            <div key={label} className="relative">
              <ButtonSurface
                aria-label={`${photo ? "Trocar" : "Adicionar"} foto ${of}`}
                disabled={loading}
                onClick={() => {
                  target.current = slot;
                  input.current?.click();
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(slot);
                }}
                onDragLeave={() => setOver(null)}
                onDrop={handleDrop(slot)}
                className={cn(
                  "relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-input active:scale-100",
                  !photo && "border-dashed text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                  over === slot && "border-ring bg-accent",
                )}
              >
                {photo ? (
                  <>
                    <img src={photo} alt="" className="size-full object-cover" />
                    <Badge variant="overlay" className="absolute bottom-2 left-2">{label}</Badge>
                  </>
                ) : (
                  <span className="flex size-full flex-col items-center justify-center gap-1">
                    {loading ? <Spinner /> : <ImagePlus aria-hidden />}
                    <span className="mt-1 text-sm font-medium text-foreground">{label}</span>
                    <span className="text-xs">{isMobile ? "Adicionar foto" : "Escolher ou arrastar"}</span>
                  </span>
                )}
              </ButtonSurface>
              {photo && (
                <Button type="button" variant="overlay" size="icon" aria-label={`Remover foto ${of}`} onClick={() => setFrame(slot)} className={cn("absolute right-2 top-2", isMobile && "size-10")}>
                  <X aria-hidden />
                </Button>
              )}
            </div>
          );
        })}
      </div>
      {error ? (
        <p role="alert" className="text-xs text-now">Não foi possível abrir essa foto. Use JPG, PNG ou WebP.</p>
      ) : (
        <p className="text-xs text-muted-foreground">Com as duas, a demonstração alterna entre início e fim.</p>
      )}
    </div>
  );
}
