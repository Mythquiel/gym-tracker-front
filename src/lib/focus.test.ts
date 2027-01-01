import { describe, expect, it } from 'vitest';
import { canAutoFocus } from './focus';

describe('canAutoFocus', () => {
  const media = (matching: string[]) => (q: string) => ({ matches: matching.includes(q) });
  it('allows a mouse + hover device', () => {
    expect(canAutoFocus(media(['(hover: hover) and (pointer: fine)']))).toBe(true);
  });
  it('refuses touch devices', () => {
    expect(canAutoFocus(media([]))).toBe(false);
  });
  it('refuses when matchMedia does not exist', () => {
    expect(canAutoFocus(undefined)).toBe(false);
  });
});
