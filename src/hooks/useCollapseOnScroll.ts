import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_COLLAPSE_CONFIG,
  expandedAt,
  nextCollapseState,
  rebaseAt,
  type CollapseConfig,
  type CollapseState,
} from '@/lib/collapseOnScroll';

interface Options {
  /** Off: the bar stays expanded and nothing listens to the scroll. */
  enabled?: boolean;
  config?: Partial<CollapseConfig>;
  /** Height (px) the collapse gives back, read at scroll time (see `freed` in lib/collapseOnScroll). */
  getFreed: () => number;
  /** The bar is inside the scroller, above the rows (the library's sticky header): collapsing shifts the rows. */
  contentAbove?: boolean;
}

/** Scroll events this soon after the bar flipped belong to the layout change, not to the user (see rebaseAt). */
const SETTLE_MS = 150;

/**
 * Tells whether a bar above/inside a scroller should be minimized because the list was scrolled down.
 * The rules are in lib/collapseOnScroll (thresholds + hysteresis); this only feeds them scroll positions,
 * on passive scroll events, and re-renders only when the collapsed flag flips. It never writes scrollTop.
 * `expand()` opens the bar by hand (a tap on it): it stays open until the list is scrolled further down.
 */
export function useCollapseOnScroll(
  scrollElement: HTMLElement | null,
  { enabled = true, config, getFreed, contentAbove = false }: Options
): { collapsed: boolean; expand: () => void } {
  const [collapsed, setCollapsed] = useState(false);
  const stateRef = useRef<CollapseState>(expandedAt(0));
  const flippedAt = useRef(0);
  const getFreedRef = useRef(getFreed);
  getFreedRef.current = getFreed;
  const configRef = useRef<CollapseConfig>({ ...DEFAULT_COLLAPSE_CONFIG, ...config });
  configRef.current = { ...DEFAULT_COLLAPSE_CONFIG, ...config };

  useEffect(() => {
    stateRef.current = expandedAt(scrollElement?.scrollTop ?? 0);
    setCollapsed(false);
    if (!enabled || !scrollElement) return;
    const onScroll = () => {
      if (performance.now() - flippedAt.current < SETTLE_MS) {
        stateRef.current = rebaseAt(stateRef.current, scrollElement.scrollTop);
        return;
      }
      const next = nextCollapseState(
        stateRef.current,
        {
          scrollTop: scrollElement.scrollTop,
          maxScroll: scrollElement.scrollHeight - scrollElement.clientHeight,
          freed: getFreedRef.current(),
          contentAbove,
        },
        configRef.current
      );
      if (next === stateRef.current) return;
      if (next.collapsed !== stateRef.current.collapsed) flippedAt.current = performance.now();
      stateRef.current = next;
      setCollapsed(next.collapsed);
    };
    scrollElement.addEventListener('scroll', onScroll, { passive: true });
    return () => scrollElement.removeEventListener('scroll', onScroll);
  }, [scrollElement, enabled, contentAbove]);

  const expand = useCallback(() => {
    flippedAt.current = performance.now();
    stateRef.current = expandedAt(scrollElement?.scrollTop ?? 0);
    setCollapsed(false);
  }, [scrollElement]);

  return { collapsed: enabled && collapsed, expand };
}
