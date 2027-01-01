import { useState } from 'react';

/** What an overlay is open for. `key` changes at each opening, so a form never starts with what another one left. */
export function useOpened<T extends object>(first: T) {
  const [state, setState] = useState<T & { open: boolean; key: number }>({ ...first, open: false, key: 0 });
  return {
    ...state,
    show: (next: T) => setState(before => ({ ...next, open: true, key: before.key + 1 })),
    onOpenChange: (open: boolean) => setState(before => ({ ...before, open })),
  };
}
