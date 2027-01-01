import { describe, expect, it } from 'vitest';
import { applyOrder, dropIndex, edgeScrollSpeed, layoutAfterMove, moveById, moveItem, sameOrder } from './reorder';

describe('moveItem / moveById', () => {
  it('moves an element and leaves the input untouched', () => {
    const input = ['a', 'b', 'c', 'd'];
    expect(moveItem(input, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(input, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(input).toEqual(['a', 'b', 'c', 'd']);
  });

  it('clamps the target and returns the same array when nothing moves', () => {
    const input = ['a', 'b', 'c'];
    expect(moveItem(input, 1, 99)).toEqual(['a', 'c', 'b']);
    expect(moveItem(input, 1, -5)).toEqual(['b', 'a', 'c']);
    expect(moveItem(input, 1, 1)).toBe(input);
    expect(moveItem(input, 7, 0)).toBe(input);
  });

  it('moves by one place and refuses at the ends and for unknown ids', () => {
    const ids = ['a', 'b', 'c'];
    expect(moveById(ids, 'b', 'up')).toEqual(['b', 'a', 'c']);
    expect(moveById(ids, 'b', 'down')).toEqual(['a', 'c', 'b']);
    expect(moveById(ids, 'a', 'up')).toBeNull();
    expect(moveById(ids, 'c', 'down')).toBeNull();
    expect(moveById(ids, 'zzz', 'down')).toBeNull();
  });
});

describe('applyOrder', () => {
  const items = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const ids = (list: { id: string }[]) => list.map((i) => i.id);

  it('sorts by the given ids and keeps the very same objects', () => {
    const result = applyOrder(items, ['c', 'a', 'd', 'b']);
    expect(ids(result)).toEqual(['c', 'a', 'd', 'b']);
    expect(result[0]).toBe(items[2]);
  });

  it('ignores unknown and duplicated ids, and appends items it was not told about in their old order', () => {
    expect(ids(applyOrder(items, ['d', 'gone', 'd', 'b']))).toEqual(['d', 'b', 'a', 'c']);
    expect(ids(applyOrder(items, []))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('sameOrder compares element by element', () => {
    expect(sameOrder(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(sameOrder(['a', 'b'], ['b', 'a'])).toBe(false);
    expect(sameOrder(['a'], ['a', 'b'])).toBe(false);
  });
});

describe('drag geometry', () => {
  // three cards 100 / 60 / 100 px tall, 16 px apart, list starts at 0
  const boxes = [{ top: 0, height: 100 }, { top: 116, height: 60 }, { top: 192, height: 100 }];

  it('dropIndex counts the other cards whose centre is above the dragged card centre', () => {
    expect(dropIndex(boxes, 0, 0)).toBe(0);      // not moved
    expect(dropIndex(boxes, 0, 60)).toBe(0);     // centre 110 < centre of card 1 (146)
    expect(dropIndex(boxes, 0, 100)).toBe(1);    // centre 150 > 146
    expect(dropIndex(boxes, 0, 400)).toBe(2);    // far below
    expect(dropIndex(boxes, 2, 0)).toBe(0);      // dragged to the top
    expect(dropIndex(boxes, 2, 90)).toBe(1);     // centre 140: below card 0's centre (50), above card 1's (146)
    expect(dropIndex(boxes, 1, -500)).toBe(0);
  });

  it('layoutAfterMove stacks the cards in the new order (by original index)', () => {
    expect(layoutAfterMove(boxes, 0, 0, 16)).toEqual([0, 116, 192]);
    // card 0 (100) goes to the end: card1 at 0, card2 at 76, card0 at 192
    expect(layoutAfterMove(boxes, 0, 2, 16)).toEqual([192, 0, 76]);
    // card 2 goes to the front
    expect(layoutAfterMove(boxes, 2, 0, 16)).toEqual([116, 232, 0]);
    expect(layoutAfterMove([], 0, 0, 16)).toEqual([]);
  });

  it('edgeScrollSpeed is 0 in the middle, grows towards the edges and has the right sign', () => {
    expect(edgeScrollSpeed(400, 0, 800)).toBe(0);
    expect(edgeScrollSpeed(0, 0, 800)).toBe(-18);
    expect(edgeScrollSpeed(-50, 0, 800)).toBe(-18);
    expect(edgeScrollSpeed(40, 0, 800)).toBeCloseTo(-9);
    expect(edgeScrollSpeed(800, 0, 800)).toBe(18);
    expect(edgeScrollSpeed(760, 0, 800)).toBeCloseTo(9);
    expect(edgeScrollSpeed(80, 0, 800)).toBe(0);
  });

  it('a very short view still has a dead zone in the middle', () => {
    expect(edgeScrollSpeed(60, 0, 120)).toBe(0);
  });
});
