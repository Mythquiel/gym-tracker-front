export type ImageLoadState = 'loading' | 'loaded' | 'error';

export interface PreviewAnimationInput {
  hasPeak: boolean;
  reducedMotion: boolean;
  start: ImageLoadState;
  peak: ImageLoadState;
}

/**
 * What the enlarged illustration does. The peak picture is only requested when it can be shown (it exists, motion is
 * not reduced, the start picture did not fail); the cross-fade only runs once BOTH pictures have loaded, so a missing
 * or slow peak picture leaves the start picture on screen instead of fading to a blank frame.
 */
export function previewAnimationPlan({ hasPeak, reducedMotion, start, peak }: PreviewAnimationInput): {
  loadPeak: boolean;
  animate: boolean;
} {
  const loadPeak = hasPeak && !reducedMotion && start !== 'error';
  return { loadPeak, animate: loadPeak && start === 'loaded' && peak === 'loaded' };
}

/** SVGs can report `naturalWidth === 0` when they have no intrinsic size, although they loaded fine. */
export function isRasterUrl(url: string): boolean {
  return !/\.svg(?:[?#]|$)/i.test(url) && !/^data:image\/svg/i.test(url);
}

/**
 * The state of an <img> that may have finished before React attached its handlers (cache), or null when the
 * element cannot tell and onLoad/onError have to decide: still loading, or an SVG without intrinsic size.
 */
export function imageStateFromElement(
  img: { complete: boolean; naturalWidth: number },
  url: string
): ImageLoadState | null {
  if (!img.complete) return null;
  if (img.naturalWidth > 0) return 'loaded';
  return isRasterUrl(url) ? 'error' : null;
}
