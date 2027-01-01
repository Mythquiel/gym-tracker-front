/** Pure helpers for reordering the exercises of a workout (no DOM, no store): see useExerciseReorder and the store. */

export type MoveDirection = 'up' | 'down';

/** A copy of `items` with the element at `from` moved to index `to` (clamped). Returns the same array when nothing moves. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const target = Math.max(0, Math.min(items.length - 1, to));
  if (from < 0 || from >= items.length || from === target) return items as T[];
  const next = items.slice();
  const [item] = next.splice(from, 1);
  next.splice(target, 0, item);
  return next;
}

/** Ids after moving `id` one place up/down, or null when it cannot move (unknown id, already first/last). */
export function moveById(ids: readonly string[], id: string, direction: MoveDirection): string[] | null {
  const from = ids.indexOf(id);
  if (from < 0) return null;
  const to = direction === 'up' ? from - 1 : from + 1;
  if (to < 0 || to >= ids.length) return null;
  return moveItem(ids, from, to);
}

export function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

/**
 * `items` sorted by `orderedIds`. Tolerant on purpose: ids that are no longer in `items` are ignored and items that
 * `orderedIds` does not mention (e.g. an exercise added while a move was being saved) keep their relative order at the end.
 * Duplicated ids count once. The objects themselves are not touched.
 */
export function applyOrder<T extends { id: string }>(items: readonly T[], orderedIds: readonly string[]): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const result: T[] = [];
  const used = new Set<string>();
  for (const id of orderedIds) {
    const item = byId.get(id);
    if (item && !used.has(id)) { result.push(item); used.add(id); }
  }
  for (const item of items) if (!used.has(item.id)) result.push(item);
  return result;
}

// ---- Geometry for dragging (all numbers are in the same coordinate space, e.g. offsets inside the scrolled list) ----

export interface Box { top: number; height: number }

/**
 * Where the dragged item (index `from`) would land if dropped with its top edge at `draggedTop`:
 * the number of OTHER items whose centre is above the dragged item's centre.
 */
export function dropIndex(boxes: readonly Box[], from: number, draggedTop: number): number {
  const centre = draggedTop + boxes[from].height / 2;
  let index = 0;
  boxes.forEach((box, i) => {
    if (i !== from && box.top + box.height / 2 < centre) index++;
  });
  return index;
}

/**
 * New top of every item (by ORIGINAL index) once item `from` sits at index `to`, stacked from the first top with `gap` between.
 * `tops[to_item]` for the moved item is where the placeholder belongs.
 */
export function layoutAfterMove(boxes: readonly Box[], from: number, to: number, gap: number): number[] {
  if (boxes.length === 0) return [];
  const order = boxes.map((_, i) => i);
  const moved = moveItem(order, from, to);
  const result = new Array<number>(boxes.length);
  let top = Math.min(...boxes.map((b) => b.top));
  for (const original of moved) {
    result[original] = top;
    top += boxes[original].height + gap;
  }
  return result;
}

/**
 * Pixels to scroll per frame while dragging near the edges of the scroll area: negative = up, positive = down,
 * 0 in the middle. Speed grows linearly from 0 at `zone` px from the edge to `maxSpeed` at the edge (and beyond).
 */
export function edgeScrollSpeed(pointerY: number, viewTop: number, viewBottom: number, zone = 80, maxSpeed = 18): number {
  zone = Math.min(zone, (viewBottom - viewTop) / 3); // a very short view must keep a dead zone in the middle
  const fromTop = pointerY - viewTop;
  const fromBottom = viewBottom - pointerY;
  if (fromTop < zone) return -maxSpeed * Math.min(1, (zone - fromTop) / zone);
  if (fromBottom < zone) return maxSpeed * Math.min(1, (zone - fromBottom) / zone);
  return 0;
}
