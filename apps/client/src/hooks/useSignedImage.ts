import { useRef, useState } from 'react';
import { useRenewLinks } from '@/hooks/useExercises';

const pathOf = (url: string | null) => url?.split('?')[0];

/**
 * The address to show of a photo whose link is signed again at each read: the first one stays until it expires, instead
 * of loading the same photo again. Null without a photo, or while the link is being renewed after it failed.
 */
export function useSignedImage(url: string | null, renewable: boolean) {
  const [shown, setShown] = useState(url);
  const [failed, setFailed] = useState<string | null>(null);
  const renewed = useRef(false);
  const renew = useRenewLinks();
  if (shown !== url && (pathOf(shown) !== pathOf(url) || failed === shown)) setShown(url);
  return {
    src: failed === shown ? null : shown,
    onError: () => {
      setFailed(shown);
      // Once: a photo that is really gone would ask for a new link forever.
      if (!renewable || renewed.current) return;
      renewed.current = true;
      renew();
    },
  };
}
