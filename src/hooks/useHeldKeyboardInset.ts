import { useEffect, type RefObject } from 'react';
import { canReleaseHeldInset } from '@/lib/keyboardViewport';
import { getKeyboardViewport, subscribeKeyboardViewport } from './useKeyboardViewport';

/**
 * Bottom padding for a list inside `scrollElement` so its last rows can scroll above an on-screen keyboard.
 * Written straight to `target.style` (no re-render). The padding grows with the keyboard but is kept after the
 * keyboard closes until the scroll position no longer needs it, so closing the keyboard never moves the list.
 */
export function useHeldKeyboardInset(scrollElement: HTMLElement | null, target: RefObject<HTMLElement>): void {
  useEffect(() => {
    const el = target.current;
    if (!scrollElement || !el) return;
    let held = 0;
    const write = (px: number) => {
      held = px;
      el.style.paddingBottom = px > 0 ? `${px}px` : '';
    };
    const tryRelease = () => {
      if (held <= 0) return;
      if (canReleaseHeldInset({
        held,
        keyboardOpen: getKeyboardViewport() !== null,
        scrollTop: scrollElement.scrollTop,
        scrollHeight: scrollElement.scrollHeight,
        clientHeight: scrollElement.clientHeight,
      })) write(0);
    };
    const onKeyboard = (kb: { inset: number } | null) => {
      if (kb) write(kb.inset);
      else tryRelease();
    };
    const initial = getKeyboardViewport();
    if (initial) write(initial.inset);
    const unsubscribe = subscribeKeyboardViewport(onKeyboard);
    scrollElement.addEventListener('scroll', tryRelease, { passive: true });
    return () => {
      unsubscribe();
      scrollElement.removeEventListener('scroll', tryRelease);
      el.style.paddingBottom = '';
    };
  }, [scrollElement, target]);
}
