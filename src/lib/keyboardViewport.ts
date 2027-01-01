/**
 * iOS Safari does not shrink the layout viewport when the on-screen keyboard opens: `innerHeight`, `100dvh` and
 * `position: fixed` boxes keep their full height and simply extend behind the keyboard. Only `window.visualViewport`
 * reports the part of the page that is really visible. Chrome on Android (resizes-content) shrinks both, so the
 * difference below is 0 there and nothing needs to change.
 */

export interface ViewportSample {
  /** `window.innerHeight`: the layout viewport. */
  layoutHeight: number;
  /** `visualViewport.height`. */
  height: number;
  /** `visualViewport.offsetTop`: how far Safari has panned the visible area down inside the layout viewport. */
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
