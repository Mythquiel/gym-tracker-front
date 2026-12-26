import { useState } from 'react';
import type { Exercise, Workout } from '@/types';

export type ExerciseSort =
  | 'alphabetical'
  | 'alphabeticalDesc'
  | 'popular'
  | 'recent'
  | 'difficultyAsc'
  | 'difficultyDesc';

export const EXERCISE_SORTS: ExerciseSort[] = [
  'alphabetical',
  'alphabeticalDesc',
  'popular',
  'recent',
  'difficultyAsc',
  'difficultyDesc',
];

const STORAGE_KEY = 'gym-exercise-sort';
const DIFFICULTY_ORDER: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };

export interface UsageStats {
  count: number;
  /** ISO date of the most recent workout that contained the exercise. */
  last: string;
}

/** How often and how recently each exercise was used, from the user's own workouts. */
export function usageStats(workouts: Workout[]): Map<string, UsageStats> {
  const stats = new Map<string, UsageStats>();
  for (const workout of workouts) {
    const seen = new Set<string>();
    for (const we of workout.exercises) {
      if (seen.has(we.exerciseId)) continue;
      seen.add(we.exerciseId);
      const current = stats.get(we.exerciseId);
      if (!current) stats.set(we.exerciseId, { count: 1, last: workout.date });
      else {
        current.count += 1;
        if (workout.date > current.last) current.last = workout.date;
      }
    }
  }
  return stats;
}

export function sortExercises(
  exercises: Exercise[],
  sort: ExerciseSort,
  stats: Map<string, UsageStats>,
  lang: 'pl' | 'en'
): Exercise[] {
  const locale = lang === 'en' ? 'en' : 'pl';
  const label = (e: Exercise) => (lang === 'en' && e.nameEn ? e.nameEn : e.name);
  // One collator is much faster than localeCompare with a locale on every comparison (708 exercises, every keystroke).
  const collator = new Intl.Collator(locale, { sensitivity: 'base' });
  const byName = (a: Exercise, b: Exercise) => collator.compare(label(a), label(b));
  const rank = (e: Exercise) => DIFFICULTY_ORDER[e.difficulty ?? ''] ?? 99;

  const list = [...exercises];
  switch (sort) {
    case 'alphabeticalDesc':
      return list.sort((a, b) => byName(b, a));
    case 'popular':
      // Exercises never used come last, in alphabetical order.
      return list.sort((a, b) => (stats.get(b.id)?.count ?? 0) - (stats.get(a.id)?.count ?? 0) || byName(a, b));
    case 'recent':
      return list.sort((a, b) => (stats.get(b.id)?.last ?? '').localeCompare(stats.get(a.id)?.last ?? '') || byName(a, b));
    case 'difficultyAsc':
      return list.sort((a, b) => rank(a) - rank(b) || byName(a, b));
    case 'difficultyDesc':
      return list.sort((a, b) => {
        const ra = rank(a) === 99 ? -1 : rank(a);
        const rb = rank(b) === 99 ? -1 : rank(b);
        return rb - ra || byName(a, b);
      });
    case 'alphabetical':
    default:
      return list.sort(byName);
  }
}

/** The chosen sort order, remembered between visits. */
export function useExerciseSort(): [ExerciseSort, (sort: ExerciseSort) => void] {
  const [sort, setSortState] = useState<ExerciseSort>(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as ExerciseSort | null;
    return saved && EXERCISE_SORTS.includes(saved) ? saved : 'alphabetical';
  });
  const setSort = (next: ExerciseSort) => {
    localStorage.setItem(STORAGE_KEY, next);
    setSortState(next);
  };
  return [sort, setSort];
}
