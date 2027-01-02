import { useState, type RefObject } from 'react';

/**
 * The `onCloseAutoFocus` of an overlay without a Radix Trigger: gives the focus back to what had it when `open` became
 * true or, when that is gone, to `fallback`.
 */
export function useReturnFocus(open: boolean, fallback?: RefObject<HTMLElement>) {
  const [wasOpen, setWasOpen] = useState(false);
  const [origin, setOrigin] = useState<Element | null>(null);
  // Read while rendering: by the effects of the overlay, the focus has already moved into it.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOrigin(document.activeElement);
  }
  return (event: Event) => {
    event.preventDefault();
    const target = origin instanceof HTMLElement && origin.isConnected && origin !== document.body ? origin : fallback?.current;
    target?.focus({ preventScroll: true });
  };
}
