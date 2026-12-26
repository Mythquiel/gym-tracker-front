import { useDeferredValue, useEffect, useMemo } from 'react';
import { useGymStore } from '@/store/useGymStore';
import { useFavouriteExercises } from '@/hooks/useFavouriteExercises';
import { isHiddenByPreferences, matchesFilters, type ExerciseFilters } from '@/lib/exerciseFilters';
import { createExerciseMatcher } from '@/lib/search';
import { sortExercises, usageStats, type ExerciseSort } from '@/lib/exerciseSort';

export type ExerciseSegment = 'all' | 'favourites' | 'recent';

/** How many of the most recently trained exercises the "Recently used" section holds. */
export const RECENT_LIMIT = 20;

interface Options {
  search: string;
  filters: ExerciseFilters;
  sort: ExerciseSort;
  segment: ExerciseSegment;
  /** Called when the chosen section became empty and the list fell back to 'all', so the caller can reset its state. */
  onSegmentFallback?: (segment: ExerciseSegment) => void;
}

/**
 * The exercises to show in the library or picker: preferences, search, filters and the chosen section
 * applied, then sorted. Also tells which sections exist (empty ones are hidden by the UI).
 */
export function useExerciseList({ search, filters, sort, segment, onSegmentFallback }: Options) {
  const exercises = useGymStore((s) => s.exercises);
  const workouts = useGymStore((s) => s.workouts);
  const { hiddenBodyParts, hiddenEquipment, language } = useGymStore((s) => s.settings);
  const { favourites } = useFavouriteExercises();
  // Typing stays responsive: the list catches up when the keyboard handler is done.
  const deferredSearch = useDeferredValue(search);

  const stats = useMemo(() => usageStats(workouts), [workouts]);

  const visible = useMemo(
    () => exercises.filter((e) => !isHiddenByPreferences(e, hiddenBodyParts, hiddenEquipment)),
    [exercises, hiddenBodyParts, hiddenEquipment]
  );

  const favouriteCount = useMemo(() => visible.filter((e) => favourites.has(e.id)).length, [visible, favourites]);

  const recentIds = useMemo(() => {
    const used = visible.filter((e) => stats.has(e.id));
    used.sort((a, b) => stats.get(b.id)!.last.localeCompare(stats.get(a.id)!.last));
    return new Set(used.slice(0, RECENT_LIMIT).map((e) => e.id));
  }, [visible, stats]);

  // A section that became empty (the last star removed) falls back to everything.
  const activeSegment: ExerciseSegment =
    segment === 'favourites' && favouriteCount === 0 ? 'all'
    : segment === 'recent' && recentIds.size === 0 ? 'all'
    : segment;

  useEffect(() => {
    if (activeSegment !== segment) onSegmentFallback?.(activeSegment);
  }, [activeSegment, segment, onSegmentFallback]);

  const items = useMemo(() => {
    const matchesSearch = createExerciseMatcher(deferredSearch);
    const matching = visible.filter((e) => {
      if (activeSegment === 'favourites' && !favourites.has(e.id)) return false;
      if (activeSegment === 'recent' && !recentIds.has(e.id)) return false;
      return matchesSearch(e) && matchesFilters(e, filters);
    });
    return sortExercises(matching, activeSegment === 'recent' ? 'recent' : sort, stats, language);
  }, [visible, deferredSearch, filters, sort, activeSegment, favourites, recentIds, stats, language]);

  return {
    items,
    segment: activeSegment,
    favouriteCount,
    recentCount: recentIds.size,
    totalCount: visible.length,
  };
}
