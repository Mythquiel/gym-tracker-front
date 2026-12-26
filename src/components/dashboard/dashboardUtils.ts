import type { Workout } from '@/types';

export function dateLocale(lang: 'pl' | 'en'): string {
  return lang === 'en' ? 'en-US' : 'pl-PL';
}

/** The newest workout that has been started but not finished (null if none). */
export function findUnfinishedWorkout(workouts: Workout[]): Workout | null {
  const open = workouts.filter((w) => !w.completed);
  if (open.length === 0) return null;
  return open.reduce((latest, w) => (new Date(w.createdAt).getTime() > new Date(latest.createdAt).getTime() ? w : latest));
}

/** The most recent finished workout by date (ties broken by creation time). */
export function findLastCompletedWorkout(workouts: Workout[]): Workout | null {
  const done = workouts.filter((w) => w.completed);
  if (done.length === 0) return null;
  return done.reduce((latest, w) => {
    const d = new Date(w.date).getTime() - new Date(latest.date).getTime();
    if (d !== 0) return d > 0 ? w : latest;
    return new Date(w.createdAt).getTime() > new Date(latest.createdAt).getTime() ? w : latest;
  });
}
