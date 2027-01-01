import { useLayoutEffect, useState, type RefObject } from 'react';

/** The nearest ancestor of `element` that scrolls (the app's <main>), else the document scroller. */
export function findScrollParent(element: HTMLElement | null): HTMLElement | null {
  let node = element?.parentElement ?? null;
  while (node) {
    const overflowY = getComputedStyle(node).overflowY;
    if (overflowY === 'auto' || overflowY === 'scroll') return node;
    node = node.parentElement;
  }
  return document.scrollingElement as HTMLElement | null;
}

/** The nearest ancestor that scrolls (the app's <main>, not the window). Null until mounted. */
export function useScrollParent(ref: RefObject<HTMLElement>): HTMLElement | null {
  const [parent, setParent] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setParent(findScrollParent(ref.current));
  }, [ref]);
  return parent;
}
