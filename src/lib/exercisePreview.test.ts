import { describe, expect, it } from 'vitest';
import { previewAnimationPlan } from './exercisePreview';

const base = { hasPeak: true, reducedMotion: false, start: 'loaded', peak: 'loaded' } as const;

describe('previewAnimationPlan', () => {
  it('animates when both pictures are loaded', () => {
    expect(previewAnimationPlan(base)).toEqual({ loadPeak: true, animate: true });
  });

  it('waits for both pictures', () => {
    expect(previewAnimationPlan({ ...base, peak: 'loading' })).toEqual({ loadPeak: true, animate: false });
    expect(previewAnimationPlan({ ...base, start: 'loading' })).toEqual({ loadPeak: true, animate: false });
  });

  it('keeps the start picture when the peak picture fails', () => {
    expect(previewAnimationPlan({ ...base, peak: 'error' })).toEqual({ loadPeak: true, animate: false });
  });

  it('does not request or show the peak picture when motion is reduced', () => {
    expect(previewAnimationPlan({ ...base, reducedMotion: true })).toEqual({ loadPeak: false, animate: false });
  });

  it('has nothing to animate without a peak picture, or when the start picture failed', () => {
    expect(previewAnimationPlan({ ...base, hasPeak: false })).toEqual({ loadPeak: false, animate: false });
    expect(previewAnimationPlan({ ...base, start: 'error' })).toEqual({ loadPeak: false, animate: false });
  });
});
