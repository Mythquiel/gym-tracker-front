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
