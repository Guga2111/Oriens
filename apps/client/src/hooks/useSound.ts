import { useCallback, useEffect, useRef } from 'react';

export const useSound = (src: string) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = new Audio(src);
    audio.load();
    audioRef.current = audio;
  }, [src]);

  return useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;

    audio.play().catch(e => {
      console.error("Error playing sound:", e);
    });
  }, []);
};
