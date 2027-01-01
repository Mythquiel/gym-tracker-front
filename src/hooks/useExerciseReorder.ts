import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { dropIndex, edgeScrollSpeed, layoutAfterMove, moveItem, type Box } from '@/lib/reorder';
import { findScrollParent } from '@/hooks/useScrollParent';

/** Pixels the pointer must travel before a press on the handle becomes a drag (a tap opens the menu instead). */
const DRAG_THRESHOLD = 6;

interface Session {
  id: string;
  pointerId: number;
  startY: number;
  lastY: number;
  /** Ids in list order when the press started; a drag is cancelled if the list changes underneath it. */
  ids: string[];
  from: number;
  active: boolean;
  measured: boolean;
  target: number;
  scroller: HTMLElement | null;
  startScroll: number;
  boxes: Box[];
  gap: number;
  cards: (HTMLElement | null)[];
  listTop: number;
  raf: number;
}

const isDocumentScroller = (el: HTMLElement) => el === document.scrollingElement || el === document.documentElement || el === document.body;

export interface ReorderResult { id: string; from: number; to: number; ids: string[] }

interface Options {
  /** The element that contains the cards (position: relative); the placeholder is drawn inside it. */
  listRef: React.RefObject<HTMLElement>;
  /** Ids of the cards, in the order they are rendered. */
  ids: string[];
  /** Called once when a drag ends on a new position. */
  onCommit: (result: ReorderResult) => void;
  /** DOM id of a card. */
  cardId?: (id: string) => string;
}

/**
 * Drag to reorder by a handle, with pointer events (no library).
 *
 * - Only the handle gets `touch-action: none`, so scrolling the list by touching anything else works as usual.
 * - While dragging, cards are moved with CSS transforms directly on the DOM (no React render per pointer move);
 *   React only learns about the start (`draggingId`: the dragged card is shown minimised and a placeholder appears)
 *   and the end (`onCommit`).
 * - Near the top/bottom edge of the scroll area (<main>) the area scrolls by itself; the card keeps following the finger.
 * - Escape or a cancelled pointer (phone call, system gesture) puts everything back.
 *
 * `getHandleProps(id)` returns what to spread on the handle button; `consumeDragClick()` is true once after a drag
 * (or until the next press) so the click that follows it can be ignored.
 */
export function useExerciseReorder({ listRef, ids, onCommit, cardId = (id) => `we-${id}` }: Options) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const placeholderRef = useRef<HTMLDivElement>(null);
  const session = useRef<Session | null>(null);
  const idsRef = useRef(ids);
  idsRef.current = ids;
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;
  const dragged = useRef(false);

  const clearStyles = useCallback((s: Session) => {
    for (const card of s.cards) {
      if (!card) continue;
      card.style.transform = '';
      card.style.willChange = '';
      card.classList.remove('reorder-lifted', 'reorder-shifting');
    }
  }, []);

  const update = useCallback(() => {
    const s = session.current;
    if (!s || !s.active || !s.measured) return;
    const scrolled = s.scroller ? s.scroller.scrollTop - s.startScroll : 0;
    const dy = s.lastY - s.startY + scrolled;
    const lifted = s.cards[s.from];
    if (lifted) lifted.style.transform = `translate3d(0, ${dy}px, 0)`;

    const target = dropIndex(s.boxes, s.from, s.boxes[s.from].top + dy);
    if (target === s.target && placeholderRef.current?.dataset.ready) return;
    s.target = target;
    const tops = layoutAfterMove(s.boxes, s.from, target, s.gap);
    s.cards.forEach((card, i) => {
      if (!card || i === s.from) return;
      const shift = tops[i] - s.boxes[i].top;
      card.style.transform = shift ? `translate3d(0, ${shift}px, 0)` : '';
    });
    const slot = placeholderRef.current;
    if (slot) {
      slot.style.top = `${tops[s.from] - s.listTop}px`;
      slot.style.height = `${s.boxes[s.from].height}px`;
      slot.dataset.ready = '1';
    }
  }, []);

  const stop = useCallback((commit: boolean) => {
    const s = session.current;
    if (!s) return;
    session.current = null;
    cancelAnimationFrame(s.raf);
    const moved = s.active && s.measured && s.target !== s.from;
    if (s.active) {
      clearStyles(s);
      dragged.current = true;
      // Stays true until the next press: the click that ends a drag must be ignored whenever it arrives.
      setDraggingId(null);
    }
    const current = idsRef.current;
    const unchanged = current.length === s.ids.length && current.every((id, i) => id === s.ids[i]);
    if (commit && moved && unchanged) {
      onCommitRef.current({ id: s.id, from: s.from, to: s.target, ids: moveItem(s.ids, s.from, s.target) });
    }
  }, [clearStyles]);

  // Measure once the dragged card has been re-rendered minimised (its height changes), then start following.
  useLayoutEffect(() => {
    const s = session.current;
    if (!draggingId || !s || s.id !== draggingId || s.measured) return;
    const list = listRef.current;
    const scroller = findScrollParent(list);
    const cards = s.ids.map((id) => document.getElementById(cardId(id)));
    if (!list || cards.some((c) => !c)) { stop(false); return; }

    const scrollTop = scroller?.scrollTop ?? 0;
    // When the page itself scrolls, positions are measured from the top of the document (origin 0), not of the scroller box.
    const origin = scroller && !isDocumentScroller(scroller) ? scroller.getBoundingClientRect().top : 0;
    const boxes: Box[] = cards.map((c) => {
      const r = c!.getBoundingClientRect();
      return { top: r.top - origin + scrollTop, height: r.height };
    });
    s.scroller = scroller;
    s.startScroll = scrollTop;
    s.boxes = boxes;
    s.cards = cards;
    s.gap = boxes.length > 1 ? Math.max(0, boxes[1].top - (boxes[0].top + boxes[0].height)) : 0;
    s.listTop = list.getBoundingClientRect().top - origin + scrollTop;
    s.target = s.from;
    s.measured = true;
    // The finger may already be below where the press started: measure relative to where the card really is.
    cards.forEach((c, i) => {
      if (!c) return;
      c.style.willChange = 'transform';
      c.classList.add(i === s.from ? 'reorder-lifted' : 'reorder-shifting');
    });
    update();

    const tick = () => {
      const cur = session.current;
      if (!cur || !cur.active) return;
      if (cur.scroller) {
        // The document scroller's own box is as tall as the whole page: the visible part is the viewport.
        const r = isDocumentScroller(cur.scroller) ? { top: 0, bottom: window.innerHeight } : cur.scroller.getBoundingClientRect();
        const speed = edgeScrollSpeed(cur.lastY, r.top, r.bottom);
        if (speed) {
          cur.scroller.scrollTop += speed;
          update();
        }
      }
      cur.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
  }, [draggingId, listRef, cardId, stop, update]);

  // Escape puts the card back. The handle itself is not focused while it is pressed, so listen on the document.
  useEffect(() => {
    if (!draggingId) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') stop(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [draggingId, stop]);

  // A drag never outlives the list it belongs to.
  useEffect(() => () => {
    const s = session.current;
    if (s) { cancelAnimationFrame(s.raf); clearStyles(s); session.current = null; }
  }, [clearStyles]);
  useEffect(() => { if (session.current) stop(false); }, [ids.join('|')]);

  const getHandleProps = useCallback((id: string) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (session.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
      // Also stops the menu from opening on press (it opens on a tap, see ReorderHandle) and text selection while dragging.
      e.preventDefault();
      dragged.current = false;
      const from = idsRef.current.indexOf(id);
      if (from < 0) return;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      session.current = {
        id, pointerId: e.pointerId, startY: e.clientY, lastY: e.clientY, ids: idsRef.current.slice(), from,
        active: false, measured: false, target: from, scroller: null, startScroll: 0, boxes: [], gap: 0, cards: [], listTop: 0, raf: 0,
      };
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const s = session.current;
      if (!s || s.pointerId !== e.pointerId) return;
      s.lastY = e.clientY;
      if (!s.active) {
        if (Math.abs(s.lastY - s.startY) < DRAG_THRESHOLD) return;
        s.active = true;
        setDraggingId(s.id);
        return;
      }
      update();
    },
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => {
      const s = session.current;
      if (!s || s.pointerId !== e.pointerId) return;
      s.lastY = e.clientY;
      update(); // the drop position is where the finger was lifted, not where the last move event was
      stop(true);
    },
    onPointerCancel: (e: ReactPointerEvent<HTMLElement>) => {
      if (session.current?.pointerId === e.pointerId) stop(false);
    },
    onLostPointerCapture: (e: ReactPointerEvent<HTMLElement>) => {
      if (session.current?.pointerId === e.pointerId) stop(false);
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  }), [stop, update]);

  return {
    /** The card being dragged (render it minimised). */
    draggingId,
    getHandleProps,
    /** Ref for the placeholder element that is rendered (inside the list) while `draggingId` is set. */
    placeholderRef,
    /** True once after a drag (or until the next press): for the click that follows a drag, which must not open the menu. */
    consumeDragClick: () => { const was = dragged.current; dragged.current = false; return was; },
  };
}
