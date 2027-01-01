import { useEffect, type RefObject } from 'react';
import { canAutoFocus } from '@/lib/focus';

/**
 * Focuses `ref` once on mount, on desktop pointer devices only (see canAutoFocus).
 * Used for the first field of the login form. Deliberately not the `autoFocus` attribute, which would also fire on phones.
 */
export function useDesktopAutoFocus(ref: RefObject<HTMLElement>) {
  useEffect(() => {
    if (canAutoFocus(typeof window !== 'undefined' ? window.matchMedia?.bind(window) : undefined)) ref.current?.focus();
  }, [ref]);
}
