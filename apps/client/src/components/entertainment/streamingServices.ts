import type { StreamingService } from '@/components/icons/ServiceLogo';

/** TMDB's provider names (as JustWatch lists them) by the mark of the service behind each one. */
const PROVIDER_NAMES: Record<string, StreamingService> = {
  'Netflix': 'Netflix',
  'Netflix basic with Ads': 'Netflix',
  'Netflix Standard with Ads': 'Netflix',
  'Crunchyroll': 'Crunchyroll',
  'Crunchyroll Amazon Channel': 'Crunchyroll',
  'Max': 'Max',
  'Max Amazon Channel': 'Max',
  'HBO Max': 'Max',
  'HBO Max Amazon Channel': 'Max',
  'Amazon Prime Video': 'Prime Video',
  'Amazon Prime Video with Ads': 'Prime Video',
  'Amazon Video': 'Prime Video',
  'Apple TV': 'Apple TV',
  'Apple TV Store': 'Apple TV',
  'Apple TV Plus': 'Apple TV+',
  'Apple TV+': 'Apple TV+',
  'Apple TV Plus Amazon Channel': 'Apple TV+',
  'Google Play Movies': 'Google Play',
};
const BY_NAME = new Map(Object.entries(PROVIDER_NAMES));

/** The mark of a provider, or undefined for one the app has no mark for. */
export const streamingService = (provider: string) => BY_NAME.get(provider);
