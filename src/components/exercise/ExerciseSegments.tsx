import { useTranslation } from '@/i18n/useTranslation';
import type { ExerciseSegment } from '@/hooks/useExerciseList';
import { FilterChip } from './FilterChip';

interface ExerciseSegmentsProps {
  value: ExerciseSegment;
  onChange: (segment: ExerciseSegment) => void;
  favouriteCount: number;
  recentCount: number;
}

/** All / Favourites / Recently used. Empty sections are not shown; with nothing to switch between, nothing is rendered. */
export function ExerciseSegments({ value, onChange, favouriteCount, recentCount }: ExerciseSegmentsProps) {
  const { t } = useTranslation();
  if (favouriteCount === 0 && recentCount === 0) return null;
  return (
    <div role="group" aria-label={t('library.segments')} className="-mx-1 flex gap-2 overflow-x-auto overscroll-x-contain px-1 py-1 [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <FilterChip pressed={value === 'all'} onClick={() => onChange('all')}>
        {t('library.segmentAll')}
      </FilterChip>
      {favouriteCount > 0 && (
        <FilterChip pressed={value === 'favourites'} onClick={() => onChange('favourites')}>
          {t('library.segmentFavourites')} ({favouriteCount})
        </FilterChip>
      )}
      {recentCount > 0 && (
        <FilterChip pressed={value === 'recent'} onClick={() => onChange('recent')}>
          {t('library.segmentRecent')} ({recentCount})
        </FilterChip>
      )}
    </div>
  );
}
