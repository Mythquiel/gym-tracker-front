import { describe, expect, it } from 'vitest';
import {
  canReleaseHeldInset,
  isSearchSubmit,
  keyboardCssVars,
  keyboardViewport,
  MIN_KEYBOARD_INSET,
  ORIENTATION_SETTLE_MS,
  trackKeyboardViewport,
  type TrackerEnv,
} from './keyboardViewport';

const base = { layoutHeight: 844, height: 844, offsetTop: 0, scale: 1 };

describe('keyboardViewport', () => {
  it('is null without a keyboard', () => {
    expect(keyboardViewport(base)).toBeNull();
  });

  it('measures the covered part when only the visual viewport shrinks (iOS Safari, Chrome on Android 108+ by default)', () => {
    expect(keyboardViewport({ ...base, height: 508 })).toEqual({ top: 0, height: 508, inset: 336 });
  });

  it('is null when the layout viewport shrinks with the keyboard (older Chrome on Android, interactive-widget=resizes-content)', () => {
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

/** A fake browser: events are dispatched by hand, frames and timers run when the test says so. */
function fakeEnv() {
  const listeners = new Map<string, Set<() => void>>();
  const target = (prefix: string) => ({
    addEventListener: (type: string, cb: () => void) => {
      const k = `${prefix}:${type}`;
      (listeners.get(k) ?? listeners.set(k, new Set()).get(k)!).add(cb);
    },
    removeEventListener: (type: string, cb: () => void) => listeners.get(`${prefix}:${type}`)?.delete(cb),
  });
  const props: Record<string, string> = {};
  const state = { innerHeight: 844, height: 844, offsetTop: 0, scale: 1 };
  const frames: Array<() => void> = [];
  const timers: Array<{ cb: () => void; at: number; id: number }> = [];
  let now = 0;
  let nextId = 1;
  const env = {
    win: { get innerHeight() { return state.innerHeight; }, ...target('win') },
    vv: { get height() { return state.height; }, get offsetTop() { return state.offsetTop; }, get scale() { return state.scale; }, ...target('vv') },
    root: { style: { setProperty: (n: string, v: string) => { props[n] = v; }, removeProperty: (n: string) => { delete props[n]; } }, dataset: {} as DOMStringMap },
    raf: (cb: () => void) => frames.push(cb),
    caf: () => {},
    setTimeout: (cb: () => void, ms: number) => { const id = nextId++; timers.push({ cb, at: now + ms, id }); return id; },
    clearTimeout: (id: number) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); },
  } as unknown as TrackerEnv;
  return {
    env, props, state,
    emit: (k: string) => listeners.get(k)?.forEach((cb) => cb()),
    frame: () => frames.splice(0).forEach((cb) => cb()),
    advance: (ms: number) => { now += ms; timers.filter((t) => t.at <= now).forEach((t) => { timers.splice(timers.indexOf(t), 1); t.cb(); }); },
    listenerCount: () => [...listeners.values()].reduce((n, set) => n + set.size, 0),
  };
}

describe('trackKeyboardViewport', () => {
  it('sets the variables when the visual viewport shrinks and removes them when it grows back', () => {
    const f = fakeEnv();
    const seen: Array<number | null> = [];
    trackKeyboardViewport(f.env, (kb) => seen.push(kb?.inset ?? null));
    expect(f.props).toEqual({});
    f.state.height = 508; f.emit('vv:resize'); f.frame();
    expect(f.props['--vv-height']).toBe('508px');
    expect(f.props['--kb-inset']).toBe('336px');
    f.state.height = 844; f.emit('vv:resize'); f.frame();
    expect(f.props).toEqual({});
    expect(seen).toEqual([null, 336, null]); // the first null is the initial measurement
  });

  it('does not set anything when the layout viewport shrinks together with the keyboard', () => {
    const f = fakeEnv();
    trackKeyboardViewport(f.env);
    f.state.innerHeight = 508; f.state.height = 508; f.emit('vv:resize'); f.frame();
    expect(f.props).toEqual({});
  });

  it('re-measures on a plain window resize (no visualViewport event)', () => {
    const f = fakeEnv();
    trackKeyboardViewport(f.env);
    f.state.height = 508; f.emit('vv:resize'); f.frame();
    // Rotation: new layout height, visual viewport keyboard of 200px; only window 'resize' is delivered.
    f.state.innerHeight = 390; f.state.height = 190; f.emit('win:resize'); f.frame();
    expect(f.props['--vv-height']).toBe('190px');
    expect(f.props['--kb-inset']).toBe('200px');
  });

  it('re-measures again after orientationchange once the sizes have settled', () => {
    const f = fakeEnv();
    trackKeyboardViewport(f.env);
    f.state.height = 508; f.emit('vv:resize'); f.frame();
    // orientationchange arrives while the old sizes are still reported...
    f.emit('win:orientationchange'); f.frame();
    expect(f.props['--kb-inset']).toBe('336px');
    // ...and the final sizes show up without any further event.
    f.state.innerHeight = 390; f.state.height = 190;
    f.advance(ORIENTATION_SETTLE_MS);
    expect(f.props['--vv-height']).toBe('190px');
    expect(f.props['--kb-inset']).toBe('200px');
  });

  it('removes its variables and listeners when disposed', () => {
    const f = fakeEnv();
    const dispose = trackKeyboardViewport(f.env);
    f.state.height = 508; f.emit('vv:resize'); f.frame();
    expect(f.listenerCount()).toBe(4);
    dispose();
    expect(f.props).toEqual({});
    expect(f.listenerCount()).toBe(0);
  });
});

describe('canReleaseHeldInset', () => {
  const base = { held: 336, keyboardOpen: false, scrollHeight: 3000, clientHeight: 600 };
  it('keeps the room while the keyboard is open', () => {
    expect(canReleaseHeldInset({ ...base, keyboardOpen: true, scrollTop: 0 })).toBe(false);
  });
  it('keeps the room while the position is in the last `held` px (releasing would clamp and jump)', () => {
    expect(canReleaseHeldInset({ ...base, scrollTop: 2400 })).toBe(false); // at the very end
    expect(canReleaseHeldInset({ ...base, scrollTop: 2100 })).toBe(false);
  });
  it('releases once the position fits in the shorter list', () => {
    expect(canReleaseHeldInset({ ...base, scrollTop: 2064 })).toBe(true);
    expect(canReleaseHeldInset({ ...base, scrollTop: 100 })).toBe(true);
  });
  it('has nothing to release without held room', () => {
    expect(canReleaseHeldInset({ ...base, held: 0, scrollTop: 2400 })).toBe(true);
  });
});

describe('isSearchSubmit', () => {
  it('accepts a plain Enter', () => {
    expect(isSearchSubmit({ key: 'Enter', keyCode: 13, nativeEvent: { isComposing: false } })).toBe(true);
  });
  it('ignores the Enter that confirms an IME composition', () => {
    expect(isSearchSubmit({ key: 'Enter', nativeEvent: { isComposing: true } })).toBe(false);
    expect(isSearchSubmit({ key: 'Enter', keyCode: 229 })).toBe(false);
    expect(isSearchSubmit({ key: 'Process', keyCode: 229 })).toBe(false);
  });
  it('ignores other keys', () => {
    expect(isSearchSubmit({ key: 'a' })).toBe(false);
  });
});
