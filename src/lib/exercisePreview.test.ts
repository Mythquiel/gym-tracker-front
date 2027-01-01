import { describe, expect, it } from 'vitest';
import { imageStateFromElement, isRasterUrl, previewAnimationPlan } from './exercisePreview';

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

describe('imageStateFromElement', () => {
  it('is loaded when complete with a width, undecided while loading', () => {
    expect(imageStateFromElement({ complete: true, naturalWidth: 300 }, 'http://x/a.png')).toBe('loaded');
    expect(imageStateFromElement({ complete: false, naturalWidth: 0 }, 'http://x/a.png')).toBeNull();
  });

  it('treats a complete raster image without width as an error', () => {
    expect(imageStateFromElement({ complete: true, naturalWidth: 0 }, 'http://x/a.webp?v=2')).toBe('error');
  });

  it('leaves a complete SVG without width to onLoad/onError', () => {
    expect(imageStateFromElement({ complete: true, naturalWidth: 0 }, 'http://x/a.svg')).toBeNull();
    expect(imageStateFromElement({ complete: true, naturalWidth: 0 }, 'http://x/a.svg?v=2')).toBeNull();
  });
});

describe('isRasterUrl', () => {
  it('recognises svg urls', () => {
    expect(isRasterUrl('https://cdn/x/1.SVG')).toBe(false);
    expect(isRasterUrl('data:image/svg+xml;base64,AAA')).toBe(false);
    expect(isRasterUrl('https://cdn/x/1.gif')).toBe(true);
  });
});
