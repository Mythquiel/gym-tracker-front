import { useEffect } from 'react';
import { trackKeyboardViewport, type KeyboardViewport } from '@/lib/keyboardViewport';

let current: KeyboardViewport | null = null;
const listeners = new Set<(kb: KeyboardViewport | null) => void>();

/** The keyboard as last measured by `useKeyboardViewport` (null: none open). */
export function getKeyboardViewport(): KeyboardViewport | null {
  return current;
}

export function subscribeKeyboardViewport(listener: (kb: KeyboardViewport | null) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Publishes the visible area as CSS variables on <html> while an on-screen keyboard covers the page
 * (see lib/keyboardViewport). Dialogs and scroll areas read them with a fallback (`var(--vv-height, 100dvh)`),
 * so nothing changes while no keyboard is open. It writes CSS only, never React state: typing and keyboard
 * animation frames do not re-render the lists. Mount once, at the app root (portaled dialogs live outside the layout).
 */
export function useKeyboardViewport(): void {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const dispose = trackKeyboardViewport(
      {
        win: window,
        vv,
        root: document.documentElement,
        raf: (cb) => requestAnimationFrame(cb),
        caf: (id) => cancelAnimationFrame(id),
        setTimeout: (cb, ms) => window.setTimeout(cb, ms),
        clearTimeout: (id) => window.clearTimeout(id),
      },
      (kb) => {
        current = kb;
        listeners.forEach((l) => l(kb));
      }
    );
    return () => {
      dispose();
      current = null;
      listeners.forEach((l) => l(null));
    };
  }, []);
}
