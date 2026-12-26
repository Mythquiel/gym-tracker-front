import { useLayoutEffect, useState, type RefObject } from 'react';

/** The nearest ancestor that scrolls (the app's <main>, not the window). Null until mounted. */
export function useScrollParent(ref: RefObject<HTMLElement>): HTMLElement | null {
  const [parent, setParent] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    let node = ref.current?.parentElement ?? null;
    while (node) {
      const overflowY = getComputedStyle(node).overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll') break;
      node = node.parentElement;
    }
    setParent(node ?? document.scrollingElement as HTMLElement | null);
  }, [ref]);
  return parent;
}
