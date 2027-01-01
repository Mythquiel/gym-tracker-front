/**
 * Pure rules for a bar that minimizes while a list is scrolled down (GYM-23).
 *
 * The bar collapses after a real downward scroll, not on a twitch, and only expands again at the top of the list,
 * after a deliberate scroll back up (when `expandTravel` is set), or when the user asks for it. The two states
 * use different thresholds (hysteresis), so the small scroll events that follow a layout change can never flip it back.
 */

export interface CollapseConfig {
  /** The list has to be scrolled at least this far (px) before the bar may collapse. */
  collapseAfter: number;
  /** ...and it has to travel this far down since it last was at rest, reversed or was expanded by hand. */
  collapseTravel: number;
  /** At or above this scrollTop the bar is always expanded (also covers iOS rubber-banding, where scrollTop < 0). */
  topZone: number;
  /** Upward travel (px) that expands a collapsed bar; null: only the top zone or an explicit expand does. */
  expandTravel: number | null;
  /** Scroll range that must remain below the viewport after the collapse (see `freed` in ScrollSample). */
  roomMargin: number;
}

export const DEFAULT_COLLAPSE_CONFIG: CollapseConfig = {
  collapseAfter: 48,
  collapseTravel: 32,
  topZone: 8,
  expandTravel: null,
  roomMargin: 48,
};

export interface CollapseState {
  collapsed: boolean;
  /** Expanded: the lowest scrollTop since the last reset (where the downward travel started).
   *  Collapsed: the highest scrollTop since (where the upward travel started). */
  anchor: number;
}

export interface ScrollSample {
  scrollTop: number;
  /** scrollHeight - clientHeight */
  maxScroll: number;
  /** How many px of height the collapse gives back (it shrinks the content or grows the scroller by this much). */
  freed: number;
}

export function expandedAt(scrollTop: number): CollapseState {
  return { collapsed: false, anchor: Math.max(0, scrollTop) };
}

/**
 * The next state for a scroll position. Collapsing needs `freed + roomMargin` of scroll range below the viewport:
 * without it the browser would clamp scrollTop right after the collapse, fire another scroll event and
 * the bar could jump back to the top zone (an expand/collapse loop on short lists).
 * Returns the same object when nothing changed.
 */
export function nextCollapseState(state: CollapseState, sample: ScrollSample, config: CollapseConfig): CollapseState {
  const maxScroll = Math.max(0, sample.maxScroll);
  const top = Math.min(Math.max(sample.scrollTop, 0), maxScroll);

  if (top <= config.topZone) {
    return !state.collapsed && state.anchor === top ? state : { collapsed: false, anchor: top };
  }

  if (!state.collapsed) {
    const anchor = Math.min(state.anchor, top);
    const wantsCollapse = top >= config.collapseAfter && top - anchor >= config.collapseTravel;
    if (wantsCollapse && maxScroll - top >= Math.max(0, sample.freed) + config.roomMargin) {
      return { collapsed: true, anchor: top };
    }
    return anchor === state.anchor ? state : { collapsed: false, anchor };
  }

  const anchor = Math.max(state.anchor, top);
  if (config.expandTravel !== null && anchor - top >= config.expandTravel) {
    return { collapsed: false, anchor: top };
  }
  return anchor === state.anchor ? state : { collapsed: true, anchor };
}
