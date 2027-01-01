import { useEffect, useRef, useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { useTranslation } from '@/i18n/useTranslation';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { imageStateFromElement, previewAnimationPlan, type ImageLoadState } from '@/lib/exercisePreview';

/** How long each position (start / peak) is shown. */
const FRAME_MS = 1200;

interface ExercisePreviewAnimationProps {
  imageUrl: string;
  imageUrlPeak?: string;
}

/**
 * The enlarged illustration of an exercise. The data has no GIF/video: an exercise has a start picture (`imageUrl`)
 * and optionally a peak picture (`imageUrlPeak`), and the "animation" is a cross-fade between the two.
 * Mounted only while the preview is open, so nothing but the row thumbnail (already cached) is downloaded before that;
 * the peak picture is not requested at all when motion is reduced. Shows a skeleton while loading and a message on error.
 */
export function ExercisePreviewAnimation({ imageUrl, imageUrlPeak }: ExercisePreviewAnimationProps) {
  const { t } = useTranslation();
  const reducedMotion = usePrefersReducedMotion();
  const [startState, setStartState] = useState<ImageLoadState>('loading');
  const [peakState, setPeakState] = useState<ImageLoadState>('loading');
  const [showPeak, setShowPeak] = useState(false);
  const startRef = useRef<HTMLImageElement>(null);
  const peakRef = useRef<HTMLImageElement>(null);

  const { loadPeak: wantsPeak, animate: animating } = previewAnimationPlan({
    hasPeak: !!imageUrlPeak,
    reducedMotion,
    start: startState,
    peak: peakState,
  });

  // An image that finished before React attached the handlers (cache) would otherwise stay on the skeleton.
  // Runs again when the peak picture mounts later (motion setting changed while the preview is open).
  useEffect(() => {
    const start = startRef.current && imageStateFromElement(startRef.current, imageUrl);
    if (start) setStartState((s) => (s === 'loading' ? start : s));
    const peak = peakRef.current && imageUrlPeak ? imageStateFromElement(peakRef.current, imageUrlPeak) : null;
    if (peak) setPeakState((s) => (s === 'loading' ? peak : s));
  }, [imageUrl, imageUrlPeak, wantsPeak]);

  useEffect(() => {
    if (!animating) {
      setShowPeak(false);
      return;
    }
    const id = window.setInterval(() => setShowPeak((v) => !v), FRAME_MS);
    return () => window.clearInterval(id);
  }, [animating]);

  return (
    <div className="space-y-1.5">
      <div
        className="relative mx-auto aspect-[4/3] w-full overflow-hidden rounded-xl bg-muted"
        style={{ maxHeight: 'calc(var(--vv-height, 100dvh) * 0.45)' }}
      >
        {startState === 'loading' && (
          <div
            role="status"
            aria-label={t('exerciseSelector.imageLoading')}
            className="absolute inset-0 bg-muted motion-safe:animate-pulse"
          />
        )}
        {startState === 'error' ? (
          <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-sm text-muted-foreground">
            <Dumbbell className="h-10 w-10" aria-hidden="true" />
            {t('exerciseSelector.imageError')}
          </div>
        ) : (
          <img
            ref={startRef}
            src={imageUrl}
            alt={t('exerciseDetail.startPosition')}
            decoding="async"
            onLoad={() => setStartState('loaded')}
            onError={() => setStartState('error')}
            className="absolute inset-0 h-full w-full object-contain motion-safe:transition-opacity motion-safe:duration-500"
            style={{ opacity: startState !== 'loaded' || (animating && showPeak) ? 0 : 1 }}
          />
        )}
        {wantsPeak && (
          <img
            ref={peakRef}
            src={imageUrlPeak}
            alt={t('exerciseDetail.peakPosition')}
            decoding="async"
            onLoad={() => setPeakState('loaded')}
            onError={() => setPeakState('error')}
            className="absolute inset-0 h-full w-full object-contain motion-safe:transition-opacity motion-safe:duration-500"
            style={{ opacity: animating && showPeak ? 1 : 0 }}
          />
        )}
      </div>
      {reducedMotion && !!imageUrlPeak && (
        <p className="text-xs text-muted-foreground">{t('exerciseSelector.imageStatic')}</p>
      )}
    </div>
  );
}
