import { describe, expect, it } from 'vitest';
import { createOnceLatch } from './addOnce';

describe('createOnceLatch', () => {
  it('runs the action once until reset', () => {
    const latch = createOnceLatch();
    let calls = 0;
    expect(latch.run(() => { calls++; })).toBe(true);
    expect(latch.run(() => { calls++; })).toBe(false);
    expect(calls).toBe(1);
    latch.reset();
    expect(latch.run(() => { calls++; })).toBe(true);
    expect(calls).toBe(2);
  });

  it('releases the latch when the action throws, so the attempt can be repeated', () => {
    const latch = createOnceLatch();
    expect(() => latch.run(() => { throw new Error('boom'); })).toThrow('boom');
    let calls = 0;
    expect(latch.run(() => { calls++; })).toBe(true);
    expect(calls).toBe(1);
  });
});
