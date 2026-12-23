import { Gamepad2 } from 'lucide-react';
import type { StreamingService } from '@/components/icons/ServiceLogo';
import { timeToBeatText } from '@/lib/entertainment-item';
import type { MediaDetail, StoreLink } from '@/types/entertainment';
import { PropertyChip } from '../PropertyChip';
import { ServiceChip } from '../ServiceChip';
import { ItemSection } from './ItemSection';
import { ChipRow, TextRow } from './LabeledRow';

/** The stores by name; one without a mark in the app gets the neutral marker. */
const STORES: Record<StoreLink['store'], { name: string; service?: StreamingService }> = {
  STEAM: { name: 'Steam', service: 'Steam' },
  EPIC_GAMES: { name: 'Epic Games Store', service: 'Epic Games Store' },
  GOG: { name: 'GOG', service: 'GOG' },
  PLAYSTATION: { name: 'PlayStation Store', service: 'PlayStation Store' },
  XBOX: { name: 'Xbox' },
  MICROSOFT: { name: 'Microsoft Store' },
  NINTENDO: { name: 'Nintendo eShop', service: 'Nintendo eShop' },
  APP_STORE: { name: 'App Store' },
  GOOGLE_PLAY: { name: 'Google Play', service: 'Google Play' },
  META_QUEST: { name: 'Meta Quest' },
};

/**
 * Lojas e tempo para zerar of a game, from the snapshot: the stores by the links IGDB gives, the platforms and the
 * average time to beat, a reference that never becomes a share of the hours played. A row without data is left out,
 * and so is the whole section when every row is.
 */
export function GameStores({ media }: { media: MediaDetail }) {
  if (media.type !== 'GAME') return null;
  const stores = media.stores ?? [];
  const platforms = media.platforms ?? [];
  const time = timeToBeatText(media.timeToBeat);
  if (!stores.length && !platforms.length && !time) return null;
  return (
    <ItemSection title="Lojas e tempo para zerar">
      <div className="flex flex-col gap-3">
        {stores.length > 0 && (
          <ChipRow label="Lojas">
            {stores.map(({ store, url }) => (
              <ServiceChip key={store} name={STORES[store].name} service={STORES[store].service} href={url} hint=", abre em nova aba" />
            ))}
          </ChipRow>
        )}
        {platforms.length > 0 && (
          <ChipRow label="Plataformas">
            {platforms.map(platform => <PropertyChip key={platform} icon={Gamepad2}>{platform}</PropertyChip>)}
          </ChipRow>
        )}
        {time && <TextRow label="Para zerar">{time}</TextRow>}
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">Dados do IGDB.</p>
    </ItemSection>
  );
}
