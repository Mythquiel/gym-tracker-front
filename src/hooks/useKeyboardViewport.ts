import { useEffect } from 'react';
import { keyboardCssVars, keyboardViewport } from '@/lib/keyboardViewport';

const VAR_NAMES = Object.keys(keyboardCssVars({ top: 0, height: 0, inset: 0 }));

/**
 * Publishes the visible area as CSS variables on <html> while an on-screen keyboard covers the page
 * (see lib/keyboardViewport). Dialogs and scroll areas read them with a fallback (`var(--vv-height, 100dvh)`),
 * so nothing changes while no keyboard is open. It writes CSS only, never React state: typing and keyboard
 * animation frames do not re-render the list.
 */
export function useKeyboardViewport(): void {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let frame = 0;
    let applied = '';

    const apply = () => {
      frame = 0;
      const kb = keyboardViewport({
        layoutHeight: window.innerHeight,
        height: vv.height,
        offsetTop: vv.offsetTop,
        scale: vv.scale,
      });
      const vars = keyboardCssVars(kb);
      const key = JSON.stringify(vars);
      if (key === applied) return;
      applied = key;
      for (const name of VAR_NAMES) {
        if (name in vars) root.style.setProperty(name, vars[name]);
        else root.style.removeProperty(name);
      }
      if (kb) root.dataset.keyboard = 'open';
      else delete root.dataset.keyboard;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };

    apply();
    vv.addEventListener('resize', schedule);
    vv.addEventListener('scroll', schedule);
    window.addEventListener('orientationchange', schedule);
    return () => {
      vv.removeEventListener('resize', schedule);
      vv.removeEventListener('scroll', schedule);
      window.removeEventListener('orientationchange', schedule);
      if (frame) cancelAnimationFrame(frame);
      applied = '';
      for (const name of VAR_NAMES) root.style.removeProperty(name);
      delete root.dataset.keyboard;
    };
  }, []);
}
