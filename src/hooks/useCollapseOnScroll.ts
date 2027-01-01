import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_COLLAPSE_CONFIG,
  expandedAt,
  nextCollapseState,
  type CollapseConfig,
  type CollapseState,
} from '@/lib/collapseOnScroll';

interface Options {
  /** Off: the bar stays expanded and nothing listens to the scroll. */
  enabled?: boolean;
  config?: Partial<CollapseConfig>;
  /** Height (px) the collapse gives back, read at scroll time (see `freed` in lib/collapseOnScroll). */
  getFreed: () => number;
}

/**
 * Tells whether a bar above/inside a scroller should be minimized because the list was scrolled down.
 * The rules are in lib/collapseOnScroll (thresholds + hysteresis); this only feeds them scroll positions,
 * on passive scroll events, and re-renders only when the collapsed flag flips. It never writes scrollTop.
 * `expand()` opens the bar by hand (a tap on it): it stays open until the list is scrolled further down.
 */
export function useCollapseOnScroll(
  scrollElement: HTMLElement | null,
  { enabled = true, config, getFreed }: Options
): { collapsed: boolean; expand: () => void } {
  const [collapsed, setCollapsed] = useState(false);
  const stateRef = useRef<CollapseState>(expandedAt(0));
  const getFreedRef = useRef(getFreed);
  getFreedRef.current = getFreed;
  const configRef = useRef<CollapseConfig>({ ...DEFAULT_COLLAPSE_CONFIG, ...config });
  configRef.current = { ...DEFAULT_COLLAPSE_CONFIG, ...config };

  useEffect(() => {
    stateRef.current = expandedAt(scrollElement?.scrollTop ?? 0);
    setCollapsed(false);
    if (!enabled || !scrollElement) return;
    const onScroll = () => {
      const next = nextCollapseState(
        stateRef.current,
        {
          scrollTop: scrollElement.scrollTop,
          maxScroll: scrollElement.scrollHeight - scrollElement.clientHeight,
          freed: getFreedRef.current(),
        },
        configRef.current
      );
      if (next === stateRef.current) return;
      stateRef.current = next;
      setCollapsed(next.collapsed);
    };
    scrollElement.addEventListener('scroll', onScroll, { passive: true });
    return () => scrollElement.removeEventListener('scroll', onScroll);
  }, [scrollElement, enabled]);

  const expand = useCallback(() => {
    stateRef.current = expandedAt(scrollElement?.scrollTop ?? 0);
    setCollapsed(false);
  }, [scrollElement]);

  return { collapsed: enabled && collapsed, expand };
}
