import { BookOpen, Film, Gamepad2, Tv, type LucideIcon } from 'lucide-react';
import { AnimeIcon } from '@/components/icons/AnimeIcon';
import type { MediaType } from '@/types/entertainment';

export const MEDIA_TYPE_ICON: Record<MediaType, LucideIcon> = {
  MOVIE: Film, SERIES: Tv, ANIME: AnimeIcon, GAME: Gamepad2, BOOK: BookOpen,
};
