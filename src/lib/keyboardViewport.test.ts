import { describe, expect, it } from 'vitest';
import { keyboardCssVars, keyboardViewport, MIN_KEYBOARD_INSET } from './keyboardViewport';

const base = { layoutHeight: 844, height: 844, offsetTop: 0, scale: 1 };

describe('keyboardViewport', () => {
  it('is null without a keyboard', () => {
    expect(keyboardViewport(base)).toBeNull();
  });

  it('measures the covered part when only the visual viewport shrinks (iOS Safari)', () => {
    expect(keyboardViewport({ ...base, height: 508 })).toEqual({ top: 0, height: 508, inset: 336 });
  });

  it('is null when the layout viewport shrinks with the keyboard (Chrome on Android)', () => {
    expect(keyboardViewport({ layoutHeight: 508, height: 508, offsetTop: 0, scale: 1 })).toBeNull();
  });

  it('subtracts the pan offset from the covered part and keeps it as the top of the visible area', () => {
    expect(keyboardViewport({ ...base, height: 508, offsetTop: 100 })).toEqual({ top: 100, height: 508, inset: 236 });
  });

  it('ignores small differences such as the collapsing toolbar', () => {
    expect(keyboardViewport({ ...base, height: 844 - (MIN_KEYBOARD_INSET - 1) })).toBeNull();
    expect(keyboardViewport({ ...base, height: 844 - MIN_KEYBOARD_INSET })).not.toBeNull();
  });

  it('ignores pinch zoom, which also shrinks the visual viewport', () => {
    expect(keyboardViewport({ ...base, height: 400, scale: 2 })).toBeNull();
  });

  it('ignores negative offsets and non-finite values', () => {
    expect(keyboardViewport({ ...base, height: 508, offsetTop: -20 })).toEqual({ top: 0, height: 508, inset: 336 });
    expect(keyboardViewport({ ...base, height: NaN })).toBeNull();
  });
});

describe('keyboardCssVars', () => {
  it('is empty without a keyboard so the CSS defaults apply', () => {
    expect(keyboardCssVars(null)).toEqual({});
  });

  it('describes the visible area', () => {
    expect(keyboardCssVars({ top: 100, height: 508, inset: 236 })).toEqual({
      '--vv-height': '508px',
      '--vv-center': '354px',
      '--kb-inset': '236px',
      '--dlg-safe-bottom': '0px',
    });
  });
});
