/**
 * With an on-screen keyboard open, browsers either
 *  - resize only the VISUAL viewport and leave the layout viewport (`innerHeight`, `100dvh`, `position: fixed`
 *    boxes) at full height, so they extend behind the keyboard: iOS Safari / standalone PWA, and Chrome on Android
 *    since version 108 (default `interactive-widget=resizes-visual`); or
 *  - resize the layout viewport too (older Chrome on Android, `interactive-widget=resizes-content`).
 * Only `window.visualViewport` is right in both cases. The code below measures how much of the layout viewport the
 * keyboard covers; it is 0 in the second case (the layout already shrank), so nothing extra happens there.
 */

export interface ViewportSample {
  /** `window.innerHeight`: the layout viewport. */
  layoutHeight: number;
  /** `visualViewport.height`. */
  height: number;
  /** `visualViewport.offsetTop`: how far the browser has panned the visible area down inside the layout viewport. */
  offsetTop: number;
  /** `visualViewport.scale`; pinch zoom also shrinks the visual viewport and must not look like a keyboard. */
  scale: number;
}

export interface KeyboardViewport {
  /** Top of the visible area in layout-viewport px. */
  top: number;
  /** Height of the visible area. */
  height: number;
  /** How much of the layout viewport (from the bottom) the keyboard covers. */
  inset: number;
}

/** Below this the difference is browser chrome noise (toolbar animation, rounding), not a keyboard. */
export const MIN_KEYBOARD_INSET = 80;

/** The visible area while a keyboard covers the page, or null when nothing covers it. */
export function keyboardViewport(sample: ViewportSample): KeyboardViewport | null {
  const { layoutHeight, height, offsetTop, scale } = sample;
  if (![layoutHeight, height, offsetTop, scale].every(Number.isFinite)) return null;
  if (scale > 1.01) return null;
  const top = Math.max(0, offsetTop);
  const inset = Math.round(layoutHeight - height - top);
  if (inset < MIN_KEYBOARD_INSET) return null;
  return { top: Math.round(top), height: Math.round(height), inset };
}

/** The CSS custom properties that describe `keyboardViewport`; an empty object means "no keyboard, use the defaults". */
export function keyboardCssVars(kb: KeyboardViewport | null): Record<string, string> {
  if (!kb) return {};
  return {
    '--vv-height': `${kb.height}px`,
    // Vertical centre of the visible area: centred dialogs use it instead of 50%.
    '--vv-center': `${kb.top + kb.height / 2}px`,
    '--kb-inset': `${kb.inset}px`,
    // The home-indicator inset lies behind the keyboard, so it no longer takes space from the dialog.
    '--dlg-safe-bottom': '0px',
  };
}

export const KEYBOARD_VAR_NAMES = Object.keys(keyboardCssVars({ top: 0, height: 0, inset: 0 }));

/** Delay for a second measurement after a rotation: iOS fires `orientationchange` before the new sizes are final. */
export const ORIENTATION_SETTLE_MS = 300;

/** The browser pieces the tracker needs; injectable so the timing logic is testable without a DOM. */
export interface TrackerEnv {
  win: Pick<Window, 'innerHeight' | 'addEventListener' | 'removeEventListener'>;
  vv: Pick<VisualViewport, 'height' | 'offsetTop' | 'scale' | 'addEventListener' | 'removeEventListener'>;
  root: { style: Pick<CSSStyleDeclaration, 'setProperty' | 'removeProperty'>; dataset: DOMStringMap };
  raf: (cb: () => void) => number;
  caf: (id: number) => void;
  setTimeout: (cb: () => void, ms: number) => number;
  clearTimeout: (id: number) => void;
}

/**
 * Keeps the CSS variables of `keyboardCssVars` on `root` up to date and reports the current keyboard to `onChange`.
 * Re-measures on visualViewport resize/scroll, on window resize and after a rotation (twice: at once and once the
 * sizes have settled), so a rotation with the keyboard open cannot leave stale values. Returns a disposer.
 */
export function trackKeyboardViewport(env: TrackerEnv, onChange?: (kb: KeyboardViewport | null) => void): () => void {
  const { win, vv, root } = env;
  let frame = 0;
  let settle = 0;
  let applied = '';

  const apply = () => {
    frame = 0;
    const kb = keyboardViewport({ layoutHeight: win.innerHeight, height: vv.height, offsetTop: vv.offsetTop, scale: vv.scale });
    const vars = keyboardCssVars(kb);
    const key = JSON.stringify(vars);
    if (key === applied) return;
    applied = key;
    for (const name of KEYBOARD_VAR_NAMES) {
      if (name in vars) root.style.setProperty(name, vars[name]);
      else root.style.removeProperty(name);
    }
    if (kb) root.dataset.keyboard = 'open';
    else delete root.dataset.keyboard;
    onChange?.(kb);
  };
  const schedule = () => {
    if (!frame) frame = env.raf(apply);
  };
  const onOrientation = () => {
    schedule();
    if (settle) env.clearTimeout(settle);
    settle = env.setTimeout(() => {
      settle = 0;
      apply();
    }, ORIENTATION_SETTLE_MS);
  };

  apply();
  vv.addEventListener('resize', schedule);
  vv.addEventListener('scroll', schedule);
  win.addEventListener('resize', schedule);
  win.addEventListener('orientationchange', onOrientation);
  return () => {
    vv.removeEventListener('resize', schedule);
    vv.removeEventListener('scroll', schedule);
    win.removeEventListener('resize', schedule);
    win.removeEventListener('orientationchange', onOrientation);
    if (frame) env.caf(frame);
    if (settle) env.clearTimeout(settle);
    for (const name of KEYBOARD_VAR_NAMES) root.style.removeProperty(name);
    delete root.dataset.keyboard;
  };
}

/**
 * The library keeps room for the keyboard under its last result. Removing that room while the last results are still
 * on screen would clamp the scroll position and make the list jump (for example when Enter closes the keyboard), so
 * it is only given up once the scroll position no longer depends on it.
 */
export function canReleaseHeldInset(input: {
  held: number;
  keyboardOpen: boolean;
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
}): boolean {
  const { held, keyboardOpen, scrollTop, scrollHeight, clientHeight } = input;
  if (keyboardOpen) return false;
  if (held <= 0) return true;
  // After the release the scrollable range is `held` shorter; the current position must still fit in it.
  return scrollTop <= scrollHeight - clientHeight - held;
}

/** Enter / the mobile "search" key, but not the Enter that confirms an IME composition (Japanese, Chinese, Korean, …). */
export function isSearchSubmit(e: { key: string; keyCode?: number; nativeEvent?: { isComposing?: boolean } }): boolean {
  if (e.key !== 'Enter') return false; // 'Process' (IME) and every other key
  if (e.nativeEvent?.isComposing) return false;
  if (e.keyCode === 229) return false; // Safari reports composition as keyCode 229
  return true;
}
