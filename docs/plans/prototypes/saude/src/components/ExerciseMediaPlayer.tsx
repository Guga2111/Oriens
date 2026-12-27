import { useEffect, useState, type SyntheticEvent } from "react";
import { Maximize2, Minimize2, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonSurface } from "./ButtonSurface";
import { cn } from "@/lib/utils";

interface ExerciseMediaPlayerProps {
  name: string;
  /** Com uma foto só, a demonstração fica parada */
  frames: string[];
  minimizable?: boolean;
  /** Quem controla o recolhimento por fora (miniatura ao lado do título no Ao Vivo mobile) */
  onMinimize?: () => void;
  aspectClass?: string;
  className?: string;
}

function PhaseIndicator({ paused, frameIdx }: { paused: boolean; frameIdx: 0 | 1 }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent px-3 pb-2.5 pt-8">
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/90">
            <span
              className={cn(
                "size-1.5 rounded-full",
                paused ? "bg-white/50" : "bg-primary",
              )}
              aria-hidden
            />
            {paused
              ? "Pausado"
              : frameIdx === 0
                ? "1/2 · Início"
                : "2/2 · Contração"}
          </span>
          <div className="flex items-center gap-1">
            <span
              className={cn(
                "h-[2.5px] w-7 rounded-full transition-colors",
                frameIdx === 0 ? "bg-white" : "bg-white/35",
              )}
            />
            <span
              className={cn(
                "h-[2.5px] w-7 rounded-full transition-colors",
                frameIdx === 1 ? "bg-white" : "bg-white/35",
              )}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Player de demonstração do movimento inspirado no openGym:
 * - Alterna suavemente entre os quadros de início e pico de contração
 *   (imagens reais em Domínio Público do yuhonas/free-exercise-db — Unlicense;
 *   pronto para receber <video> MP4/WebM quando licenciado na #323).
 * - Toque em qualquer ponto pausa/retoma a animação (único controle de pausa: o ícone no canto é só visual).
 * - Botão "Minimizar" recolhe o palco para dar máxima área às séries no celular.
 */
export function ExerciseMediaPlayer({
  name,
  frames,
  minimizable = true,
  onMinimize,
  aspectClass = "aspect-[16/10]",
  className,
}: ExerciseMediaPlayerProps) {
  const [paused, setPaused] = useState(false);
  const [frameIdx, setFrameIdx] = useState<0 | 1>(0);
  const [minimized, setMinimized] = useState(false);
  const [failed, setFailed] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const animated = frames.length > 1;

  useEffect(() => {
    setFrameIdx(0);
    setFailed(false);
    setPortrait(false);
  }, [frames[0], frames[1]]);

  useEffect(() => {
    if (paused || minimized || !animated) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const id = setInterval(() => {
      setFrameIdx((f) => (f === 0 ? 1 : 0));
    }, 950);
    return () => clearInterval(id);
  }, [paused, minimized, animated]);

  // Foto de celular em pé aparece inteira; cortada em 16:9, o movimento sumiria
  const showWholePortrait = (e: SyntheticEvent<HTMLImageElement>) => {
    if (e.currentTarget.naturalHeight > e.currentTarget.naturalWidth) setPortrait(true);
  };

  if (minimized) {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-3 rounded-xl bg-muted/55 px-3 py-2",
          className,
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={frames[0]}
            alt={name}
            className="size-9 shrink-0 rounded-lg object-cover"
          />
          <div className="min-w-0 text-xs">
            <div className="truncate font-medium text-foreground">Demonstração recolhida</div>
            <div className="truncate text-muted-foreground">{name}</div>
          </div>
        </div>
        <Button
          type="button"
          onClick={() => setMinimized(false)}
          variant="outline" size="sm" className="h-9 shrink-0"
        >
          <Maximize2 aria-hidden />
          Mostrar
        </Button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl bg-muted/35 select-none",
        className,
      )}
    >
      <ButtonSurface
        onClick={() => setPaused((p) => !p)}
        disabled={!animated}
        aria-label={!animated ? `Foto de ${name}` : paused ? `Retomar demonstração de ${name}` : `Pausar demonstração de ${name}`}
        className={cn(
          "relative block w-full bg-black/5 text-left focus-visible:ring-inset disabled:opacity-100",
          animated ? "cursor-pointer" : "disabled:cursor-default",
          aspectClass,
        )}
      >
        {!failed ? (
          <>
            <img
              src={frames[0]}
              alt={`${name} — fase inicial`}
              onError={() => setFailed(true)}
              onLoad={showWholePortrait}
              className={cn(
                "absolute inset-0 h-full w-full transition-opacity duration-200",
                portrait ? "object-contain" : "object-cover",
                frameIdx === 0 ? "opacity-100" : "opacity-0",
              )}
            />
            {animated && (
              <img
                src={frames[1]}
                alt={`${name} — pico de contração`}
                onError={() => setFailed(true)}
                onLoad={showWholePortrait}
                className={cn(
                  "absolute inset-0 h-full w-full transition-opacity duration-200",
                  portrait ? "object-contain" : "object-cover",
                  frameIdx === 1 ? "opacity-100" : "opacity-0",
                )}
              />
            )}
          </>
        ) : (
          <div className="flex h-full items-center justify-center p-6 text-center text-xs text-muted-foreground">
            Prévia offline indisponível para {name}
          </div>
        )}

        {/* Scrim sutil apenas na base com fase + barras de progresso (sem 3 pills pesados cobrindo a foto) */}
        {animated && <PhaseIndicator paused={paused} frameIdx={frameIdx} />}
      </ButtonSurface>

      {/* Controles compactos de vidro no canto inferior direito */}
      <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1.5">
        {animated && (
          <span
            aria-hidden
            className="flex size-9 items-center justify-center rounded-lg bg-black/50 text-white backdrop-blur-sm"
          >
            {paused ? <Play className="size-3.5 fill-current" /> : <Pause className="size-3.5 fill-current" />}
          </span>
        )}
        {minimizable && (
          <Button
            type="button"
            onClick={() => (onMinimize ? onMinimize() : setMinimized(true))}
            aria-label="Recolher demonstração"
            title="Recolher vídeo"
            variant="overlay" size="icon" className="pointer-events-auto size-9"
          >
            <Minimize2 aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}
