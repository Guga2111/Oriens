import { useLayoutEffect, useRef, type MutableRefObject } from 'react';

/** The value of the last render on screen, for a timer, listener or cleanup that must not run again when it changes. */
export function useLatest<T>(value: T): Readonly<MutableRefObject<T>> {
  const latestRef = useRef(value);
  useLayoutEffect(() => { latestRef.current = value; });
  return latestRef;
}
