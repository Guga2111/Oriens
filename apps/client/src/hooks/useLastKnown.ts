import { useState } from 'react';

/** The last value that arrived. What a dialog was opened with stays while its reading, which changed, is on the way or fails. */
export function useLastKnown<T>(value: T | undefined): T | undefined {
  const [known, setKnown] = useState(value);
  if (value !== undefined && value !== known) setKnown(value);
  return value ?? known;
}
