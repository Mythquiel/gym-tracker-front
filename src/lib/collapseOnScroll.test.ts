import { describe, expect, it } from 'vitest';
import {
  DEFAULT_COLLAPSE_CONFIG,
  expandedAt,
  nextCollapseState,
  type CollapseConfig,
  type CollapseState,
} from './collapseOnScroll';

const cfg: CollapseConfig = DEFAULT_COLLAPSE_CONFIG;
const up: CollapseConfig = { ...cfg, expandTravel: 48 };
const base = { maxScroll: 5000, freed: 200 };

/** Feeds a scroll path through the reducer; returns the collapsed flag after each step. */
function run(path: number[], config: CollapseConfig, start: CollapseState = expandedAt(0), sample = base) {
  let state = start;
  const flags: boolean[] = [];
  for (const scrollTop of path) {
    state = nextCollapseState(state, { ...sample, scrollTop }, config);
    flags.push(state.collapsed);
  }
  return { state, flags };
}

describe('collapseOnScroll', () => {
  it('stays expanded on small movements near the top', () => {
    expect(run([0, 3, 10, 20, 30, 40], cfg).flags.every((c) => !c)).toBe(true);
  });

  it('collapses after a real downward scroll and stays collapsed while scrolling on', () => {
    const { flags } = run([0, 20, 40, 60, 80, 200, 400, 1000], cfg);
    expect(flags).toEqual([false, false, false, true, true, true, true, true]);
  });

  it('does not collapse when the travel since the anchor is small (tap on the bar half way down the list)', () => {
    // Expanded by hand at 500: needs collapseTravel (32) more px of downward travel.
    const { flags } = run([500, 510, 520, 531, 532], cfg, expandedAt(500));
    expect(flags).toEqual([false, false, false, false, true]);
  });

  it('a collapsed bar does not re-expand while scrolling down or jittering (no upward-travel option)', () => {
    const { flags } = run([100, 90, 120, 60, 400, 380, 390, 60], cfg, { collapsed: true, anchor: 100 });
    expect(flags.every((c) => c)).toBe(true);
  });

  it('expands at the top zone, including iOS rubber-banding (negative scrollTop)', () => {
    expect(run([300, 8], cfg, { collapsed: true, anchor: 300 }).flags).toEqual([true, false]);
    expect(run([300, -40], cfg, { collapsed: true, anchor: 300 }).state.collapsed).toBe(false);
  });

  it('with expandTravel it expands after a deliberate scroll up, not after a twitch', () => {
    const { flags } = run([400, 380, 360, 352, 340, 351], up, { collapsed: true, anchor: 400 });
    // 400 -> 340 is 60px up from the anchor: expands at the step that crosses 48px (352 is 48px below 400).
    expect(flags).toEqual([true, true, true, false, false, false]);
  });

  it('the upward anchor follows the highest position, so a scroll down resets the upward travel', () => {
    const { flags } = run([400, 380, 600, 570, 552], up, { collapsed: true, anchor: 400 });
    expect(flags).toEqual([true, true, true, true, false]);
  });

  it('after expanding on scroll up it needs fresh downward travel to collapse again (no oscillation)', () => {
    const { flags } = run([400, 350, 360, 370, 380, 392], up, { collapsed: true, anchor: 400 });
    // expanded at 350 (anchor 350); 360/370/380 travel < 32; 392 - 350 = 42 >= 32 collapses.
    expect(flags).toEqual([true, false, false, false, false, true]);
  });

  it('records no flip-flop for a long continuous scroll down and back up', () => {
    const path = [
      ...Array.from({ length: 100 }, (_, i) => i * 10),
      ...Array.from({ length: 100 }, (_, i) => 990 - i * 10),
    ];
    const { flags } = run(path, up);
    const changes = flags.filter((f, i) => i > 0 && f !== flags[i - 1]).length;
    expect(changes).toBe(2); // one collapse on the way down, one expand on the way up
  });

  it('never collapses when the collapse would leave no scroll range (the clamp would bounce it back)', () => {
    // freed 200 + margin 48: a list with only 200px of range left after 60px scrolled must not collapse.
    const sample = { maxScroll: 260, freed: 200 };
    expect(run([0, 30, 60, 60], cfg, expandedAt(0), sample).flags.every((c) => !c)).toBe(true);
    // ...but it does once there is enough range.
    expect(run([0, 30, 60], cfg, expandedAt(0), { maxScroll: 400, freed: 200 }).state.collapsed).toBe(true);
  });

  it('clamps scrollTop to the scroll range (bottom rubber-banding does not count as travel)', () => {
    const { state } = run([1000, 1080], up, { collapsed: true, anchor: 1000 }, { maxScroll: 1000, freed: 0 });
    expect(state.collapsed).toBe(true);
    expect(state.anchor).toBe(1000);
  });

  it('returns the same object when nothing changed', () => {
    const s = expandedAt(0);
    expect(nextCollapseState(s, { ...base, scrollTop: 0 }, cfg)).toBe(s);
    const c: CollapseState = { collapsed: true, anchor: 100 };
    expect(nextCollapseState(c, { ...base, scrollTop: 90 }, cfg)).toBe(c);
  });

  it('expandedAt anchors the downward travel at the current position', () => {
    expect(expandedAt(300)).toEqual({ collapsed: false, anchor: 300 });
    expect(expandedAt(-5)).toEqual({ collapsed: false, anchor: 0 });
  });
});
