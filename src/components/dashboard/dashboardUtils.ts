import { parseISO } from 'date-fns';
import type { Workout } from '@/types';
import { countsAsWorkout } from '@/lib/sets';

export function dateLocale(lang: 'pl' | 'en'): string {
  return lang === 'en' ? 'en-US' : 'pl-PL';
}

/** The newest workout that has been started but not finished (null if none). */
export function findUnfinishedWorkout(workouts: Workout[]): Workout | null {
  const open = workouts.filter((w) => !w.completed);
  if (open.length === 0) return null;
  return open.reduce((latest, w) => (parseISO(w.createdAt).getTime() > parseISO(latest.createdAt).getTime() ? w : latest));
}

/** The most recent finished workout by date (ties broken by creation time). */
export function findLastCompletedWorkout(workouts: Workout[]): Workout | null {
  const done = workouts.filter(countsAsWorkout);
  if (done.length === 0) return null;
  return done.reduce((latest, w) => {
    // parseISO: a date-only 'yyyy-MM-dd' is local midnight (new Date() would read it as UTC and shift the day).
    const d = parseISO(w.date).getTime() - parseISO(latest.date).getTime();
    if (d !== 0) return d > 0 ? w : latest;
    return parseISO(w.createdAt).getTime() > parseISO(latest.createdAt).getTime() ? w : latest;
  });
}

/** Integer ticks 0..top with at most ~5 labels; `top` is always >= max so no bar is clipped. */
export function wholeNumberAxis(max: number): { ticks: number[]; top: number } {
  const peak = Math.max(max, 1);
  const step = Math.ceil(peak / 4);
  const top = Math.ceil(peak / step) * step;
  return { ticks: Array.from({ length: top / step + 1 }, (_, i) => i * step), top };
}
